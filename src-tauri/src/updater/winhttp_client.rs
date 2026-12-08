use super::parse_http_url;
use std::ffi::c_void;
use std::ptr::{null, null_mut};
use windows_sys::Win32::Foundation::GetLastError;
use windows_sys::Win32::Networking::WinHttp::{
    WinHttpCloseHandle, WinHttpConnect, WinHttpOpen, WinHttpOpenRequest, WinHttpQueryDataAvailable,
    WinHttpQueryHeaders, WinHttpReadData, WinHttpReceiveResponse, WinHttpSendRequest,
    WinHttpSetOption, WinHttpSetTimeouts, WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY,
    WINHTTP_ACCESS_TYPE_DEFAULT_PROXY, WINHTTP_FLAG_SECURE, WINHTTP_FLAG_SECURE_PROTOCOL_TLS1_2,
    WINHTTP_FLAG_SECURE_PROTOCOL_TLS1_3, WINHTTP_OPTION_SECURE_PROTOCOLS,
    WINHTTP_QUERY_FLAG_NUMBER, WINHTTP_QUERY_STATUS_CODE,
};

struct Handle(*mut c_void);

impl Drop for Handle {
    fn drop(&mut self) {
        if !self.0.is_null() {
            unsafe {
                let _ = WinHttpCloseHandle(self.0);
            }
        }
    }
}

fn to_wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(std::iter::once(0)).collect()
}

/// Performs a native WinHTTP GET request (no PowerShell / curl child process),
/// streaming response chunks into `on_chunk`. Supports Win7 SP1 through Win11
/// and honors system / PAC proxies automatically.
pub fn get_stream(
    url: &str,
    user_agent: &str,
    extra_headers: Option<&str>,
    receive_timeout_ms: i32,
    on_chunk: impl FnMut(&[u8]) -> Result<(), String>,
) -> Result<(), String> {
    get_stream_inner(
        url,
        user_agent,
        extra_headers,
        receive_timeout_ms,
        None,
        on_chunk,
    )
}

/// Stop reading and close the request at the cap, even if a server ignores Range.
pub fn get_sample(
    url: &str,
    user_agent: &str,
    limit: u64,
    on_chunk: impl FnMut(&[u8]) -> Result<(), String>,
) -> Result<(), String> {
    get_stream_inner(
        url,
        user_agent,
        Some("Range: bytes=0-262143\r\nAccept-Encoding: identity\r\n"),
        2_000,
        Some(limit),
        on_chunk,
    )
}

fn get_stream_inner(
    url: &str,
    user_agent: &str,
    extra_headers: Option<&str>,
    receive_timeout_ms: i32,
    limit: Option<u64>,
    mut on_chunk: impl FnMut(&[u8]) -> Result<(), String>,
) -> Result<(), String> {
    let (is_https, host, port, path) = parse_http_url(url)?;
    let ua_w = to_wide(user_agent);

    // Win8.1/10/11: AUTOMATIC_PROXY reads user IE/system proxy & PAC automatically.
    // Win7 SP1 fallback: DEFAULT_PROXY.
    let session_raw = unsafe {
        let h = WinHttpOpen(
            ua_w.as_ptr(),
            WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY,
            null(),
            null(),
            0,
        );
        if !h.is_null() {
            h
        } else {
            WinHttpOpen(
                ua_w.as_ptr(),
                WINHTTP_ACCESS_TYPE_DEFAULT_PROXY,
                null(),
                null(),
                0,
            )
        }
    };
    if session_raw.is_null() {
        let err = unsafe { GetLastError() };
        return Err(format!("初始化 WinHTTP 会话失败 (错误码 {})", err));
    }
    let session = Handle(session_raw);

    unsafe {
        let connect_timeout = receive_timeout_ms.min(15_000);
        let _ = WinHttpSetTimeouts(
            session.0,
            connect_timeout,
            connect_timeout,
            receive_timeout_ms.min(30_000),
            receive_timeout_ms,
        );
        let mut protocols =
            WINHTTP_FLAG_SECURE_PROTOCOL_TLS1_2 | WINHTTP_FLAG_SECURE_PROTOCOL_TLS1_3;
        if WinHttpSetOption(
            session.0,
            WINHTTP_OPTION_SECURE_PROTOCOLS,
            &protocols as *const u32 as *const c_void,
            std::mem::size_of::<u32>() as u32,
        ) == 0
        {
            protocols = WINHTTP_FLAG_SECURE_PROTOCOL_TLS1_2;
            let _ = WinHttpSetOption(
                session.0,
                WINHTTP_OPTION_SECURE_PROTOCOLS,
                &protocols as *const u32 as *const c_void,
                std::mem::size_of::<u32>() as u32,
            );
        }
    }

    let host_w = to_wide(&host);
    let connect_raw = unsafe { WinHttpConnect(session.0, host_w.as_ptr(), port, 0) };
    if connect_raw.is_null() {
        let err = unsafe { GetLastError() };
        return Err(format!("连接更新服务器失败 (错误码 {})", err));
    }
    let connect = Handle(connect_raw);

    let verb_w = to_wide("GET");
    let path_w = to_wide(&path);
    let flags = if is_https { WINHTTP_FLAG_SECURE } else { 0 };
    let req_raw = unsafe {
        WinHttpOpenRequest(
            connect.0,
            verb_w.as_ptr(),
            path_w.as_ptr(),
            null(),
            null(),
            null(),
            flags,
        )
    };
    if req_raw.is_null() {
        let err = unsafe { GetLastError() };
        return Err(format!("创建更新请求失败 (错误码 {})", err));
    }
    let request = Handle(req_raw);

    let headers_w = extra_headers.map(to_wide);
    let (hdr_ptr, hdr_len) = match &headers_w {
        Some(buf) => (buf.as_ptr(), (buf.len().saturating_sub(1)) as u32),
        None => (null(), 0),
    };

    let sent = unsafe { WinHttpSendRequest(request.0, hdr_ptr, hdr_len, null(), 0, 0, 0) };
    if sent == 0 {
        let err = unsafe { GetLastError() };
        return Err(format!(
            "连接 GitHub 检查更新失败，请检查网络或代理 (错误码 {})",
            err
        ));
    }

    let received = unsafe { WinHttpReceiveResponse(request.0, null_mut()) };
    if received == 0 {
        let err = unsafe { GetLastError() };
        return Err(format!(
            "等待更新服务器响应失败，请检查网络或代理 (错误码 {})",
            err
        ));
    }

    let mut status_code: u32 = 0;
    let mut status_size = std::mem::size_of::<u32>() as u32;
    let got_status = unsafe {
        WinHttpQueryHeaders(
            request.0,
            WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER,
            null(),
            &mut status_code as *mut u32 as *mut c_void,
            &mut status_size,
            null_mut(),
        )
    };
    if got_status == 0 {
        let err = unsafe { GetLastError() };
        return Err(format!("读取 HTTP 状态码失败 (错误码 {})", err));
    }
    if !(200..=299).contains(&status_code) {
        return Err(format!("服务器返回 HTTP {}", status_code));
    }

    let mut buf = vec![0u8; 32 * 1024];
    let mut total = 0u64;
    loop {
        let mut available: u32 = 0;
        if unsafe { WinHttpQueryDataAvailable(request.0, &mut available) } == 0 {
            let err = unsafe { GetLastError() };
            return Err(format!("读取网络数据流失败 (错误码 {})", err));
        }
        if available == 0 {
            break;
        }
        let mut remaining = available as usize;
        while remaining > 0 {
            let capacity = limit
                .map(|limit| limit.saturating_sub(total))
                .unwrap_or(u64::MAX);
            if capacity == 0 {
                return Ok(());
            }
            let to_read = remaining
                .min(buf.len())
                .min(capacity.min(usize::MAX as u64) as usize) as u32;
            let mut bytes_read: u32 = 0;
            if unsafe {
                WinHttpReadData(
                    request.0,
                    buf.as_mut_ptr() as *mut c_void,
                    to_read,
                    &mut bytes_read,
                )
            } == 0
            {
                let err = unsafe { GetLastError() };
                return Err(format!("读取响应内容失败 (错误码 {})", err));
            }
            if bytes_read == 0 {
                break;
            }
            on_chunk(&buf[..bytes_read as usize])?;
            total += bytes_read as u64;
            if limit.is_some_and(|limit| total >= limit) {
                return Ok(());
            }
            remaining = remaining.saturating_sub(bytes_read as usize);
        }
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{Read, Write};
    #[test]
    fn ignored_range_is_still_bounded_and_http_errors_are_rejected() {
        for (status, expected) in [("200 OK", true), ("503 Unavailable", false)] {
            let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
            let url = format!("http://{}/sample", listener.local_addr().unwrap());
            let worker = std::thread::spawn(move || {
                let (mut stream, _) = listener.accept().unwrap();
                stream
                    .set_write_timeout(Some(std::time::Duration::from_secs(2)))
                    .unwrap();
                stream
                    .set_read_timeout(Some(std::time::Duration::from_secs(2)))
                    .unwrap();
                let mut request = [0u8; 4096];
                let _ = stream.read(&mut request);
                let mut body = vec![b'x'; 2 * 1024 * 1024];
                body[..2].copy_from_slice(b"MZ");
                let _ = write!(
                    stream,
                    "HTTP/1.1 {status}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
                    body.len()
                );
                let _ = stream.write_all(&body);
            });
            let mut bytes = 0;
            let result = get_sample(&url, "Deskling-Test", 256 * 1024, |chunk| {
                bytes += chunk.len();
                Ok(())
            });
            assert_eq!(result.is_ok(), expected);
            assert_eq!(bytes, if expected { 256 * 1024 } else { 0 });
            worker.join().unwrap();
        }
    }
}
