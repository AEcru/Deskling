//! Short, reentrant write transaction shared by GUI and independent MCP processes.
use std::{cell::Cell, fs::{File,OpenOptions}, marker::PhantomData, path::Path, rc::Rc};
thread_local! { static DEPTH:Cell<u32>=const {Cell::new(0)}; }
pub struct ProfileWriteGuard { file:Option<File>, _thread:PhantomData<Rc<()>> }
pub fn acquire()->Result<ProfileWriteGuard,String> {
    acquire_at(&crate::config::app_data_dir().join(".profile-write.lock"))
}
fn acquire_at(path:&Path)->Result<ProfileWriteGuard,String> {
    if DEPTH.with(|depth|{let n=depth.get();if n>0 {depth.set(n+1);true}else{false}}) {
        return Ok(ProfileWriteGuard{file:None,_thread:PhantomData});
    }
    if let Some(parent)=path.parent(){std::fs::create_dir_all(parent).map_err(|_|"write-failed")?;}
    let file=OpenOptions::new().read(true).write(true).create(true).truncate(false).open(path).map_err(|_|"write-failed")?;
    file.try_lock().map_err(|_|"profile-busy")?;
    DEPTH.with(|depth|depth.set(1));Ok(ProfileWriteGuard{file:Some(file),_thread:PhantomData})
}
impl Drop for ProfileWriteGuard {
    fn drop(&mut self){
        DEPTH.with(|depth|depth.set(depth.get().saturating_sub(1)));
        if let Some(file)=&self.file {let _=file.unlock();}
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn child_lock_probe(){if let Ok(path)=std::env::var("DESKLING_TEST_PROFILE_LOCK"){assert!(acquire_at(Path::new(&path)).is_err());}}
    #[test]
    fn profile_lock_is_reentrant_and_excludes_other_processes(){
        let directory=std::env::temp_dir().join(format!("deskling-lock-test-{}",std::process::id()));std::fs::create_dir_all(&directory).unwrap();
        let path=directory.join("write.lock");
        {let _outer=acquire_at(&path).unwrap();let _inner=acquire_at(&path).unwrap();
        let result=std::process::Command::new(std::env::current_exe().unwrap()).args(["--exact","profile_lock::tests::child_lock_probe"]).env("DESKLING_TEST_PROFILE_LOCK",&path).output().unwrap();assert!(result.status.success(),"{}",String::from_utf8_lossy(&result.stdout));assert!(String::from_utf8_lossy(&result.stdout).contains("1 passed"));}
        drop(acquire_at(&path).unwrap());std::fs::remove_dir_all(directory).unwrap();
    }
}
