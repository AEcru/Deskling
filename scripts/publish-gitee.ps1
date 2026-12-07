#Requires -Version 7.0
param(
    [Parameter(Mandatory)][ValidatePattern('^\d+\.\d+\.\d+$')][string]$Version,
    [Parameter(Mandatory)][string]$InstallerPath,
    [Parameter(Mandatory)][ValidatePattern('^[0-9a-f]{40}$')][string]$Commit,
    [string]$NotesPath
)
$ErrorActionPreference = 'Stop'
if (-not $env:DESKLING_GITEE_TOKEN) { throw 'Set DESKLING_GITEE_TOKEN for this process only.' }
$repo = 'https://gitee.com/api/v5/repos/aecru/deskling'
$headers = @{ Authorization = 'Bearer ' + $env:DESKLING_GITEE_TOKEN; 'User-Agent' = 'Deskling-Release-Publisher' }
$installer = Get-Item -LiteralPath $InstallerPath
$expectedName = "Deskling_${Version}_x64-setup.exe"
if ($installer.Name -cne $expectedName -or $installer.Length -lt 500000 -or $installer.Length -gt 100MB) { throw 'Unexpected installer name or size.' }
$fileVersion = [Version]$installer.VersionInfo.FileVersion
$requestedVersion = [Version]$Version
if ($fileVersion.Major -ne $requestedVersion.Major -or $fileVersion.Minor -ne $requestedVersion.Minor -or $fileVersion.Build -ne $requestedVersion.Build) { throw 'Installer resource version differs from the release version.' }
$sha = (Get-FileHash -LiteralPath $installer.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
$checksumName = "SHA256SUMS-${Version}.txt"
$checksumPath = Join-Path $installer.DirectoryName $checksumName
[IO.File]::WriteAllText($checksumPath, "$sha  $expectedName`n", [Text.UTF8Encoding]::new($false))
$notes = if ($NotesPath) { [IO.File]::ReadAllText((Get-Item -LiteralPath $NotesPath).FullName) } else {
    "Deskling $Version · Windows x64`n`nBased on https://github.com/qianyiai/KuroCat (MIT).`nGitHub: https://github.com/AEcru/Deskling`n`n国内镜像：同一构建产物，安装前验证SHA-256及大小。"
}
if ($notes.Contains('<!-- deskling-update')) { throw 'Notes must not contain update metadata.' }
function Api([string]$method, [string]$url, $body) {
    Invoke-RestMethod -Method $method -Uri $url -Headers $headers -ContentType 'application/json' -Body ($body | ConvertTo-Json -Depth 8) -TimeoutSec 30
}
# The source commit must already exist in this repository.
$null = Invoke-RestMethod -Uri "$repo/commits/$Commit" -Headers $headers -TimeoutSec 20
$release = $null
try { $release = Invoke-RestMethod -Uri "$repo/releases/tags/v$Version" -Headers $headers -TimeoutSec 20 }
catch { if ([int]$_.Exception.Response.StatusCode -ne 404) { throw } }
if ($release -and -not $release.prerelease) { throw 'A stable release already exists. Published installers are immutable; use a new version.' }
if (-not $release) {
    $release = Api Post "$repo/releases" @{ tag_name = "v$Version"; target_commitish = $Commit; name = "Deskling $Version"; body = $notes; prerelease = $true }
}
function ConfirmReleaseCommit {
    $tagCommit = Invoke-RestMethod -Uri "$repo/commits/v$Version" -Headers $headers -TimeoutSec 20
    if ($tagCommit.sha -ine $Commit) { throw 'Release tag points to a different source commit. Refusing to publish or rewrite the tag.' }
}
ConfirmReleaseCommit
$attachments = @(Invoke-RestMethod -Uri "$repo/releases/$($release.id)/attach_files?per_page=100" -Headers $headers -TimeoutSec 20)
foreach ($file in @($installer, (Get-Item -LiteralPath $checksumPath))) {
    $existing = @($attachments | Where-Object name -CEQ $file.Name)
    if ($existing.Count -gt 1 -or ($existing.Count -eq 1 -and $existing[0].size -ne $file.Length)) { throw 'Existing staging asset differs; refusing replacement.' }
    if ($existing.Count -eq 0) {
        $uploaded = Invoke-RestMethod -Method Post -Uri "$repo/releases/$($release.id)/attach_files" -Headers $headers -Form @{ file = $file } -TimeoutSec 180
        if ($uploaded.name -cne $file.Name -or $uploaded.size -ne $file.Length) { throw 'Uploaded asset metadata mismatch.' }
    }
}
# Verify the public payload without sending a credential, before announcing a stable update.
$publicPrefix = "https://gitee.com/aecru/deskling/releases/download/v$Version/"
$client = [Net.Http.HttpClient]::new()
$client.Timeout = [TimeSpan]::FromSeconds(180)
$client.DefaultRequestHeaders.UserAgent.ParseAdd('Deskling-Release-Verification')
try {
    $response = $client.GetAsync($publicPrefix + $expectedName, [Net.Http.HttpCompletionOption]::ResponseHeadersRead).GetAwaiter().GetResult()
    $null = $response.EnsureSuccessStatusCode()
    $stream = $response.Content.ReadAsStreamAsync().GetAwaiter().GetResult()
    $hasher = [Security.Cryptography.SHA256]::Create()
    try { $remoteSha = [Convert]::ToHexString($hasher.ComputeHash($stream)).ToLowerInvariant() }
    finally { $stream.Dispose(); $hasher.Dispose(); $response.Dispose() }
    if ($remoteSha -cne $sha) { throw 'Anonymous installer download failed SHA-256 verification.' }
    $remoteChecksum = $client.GetStringAsync($publicPrefix + $checksumName).GetAwaiter().GetResult()
    if ($remoteChecksum.Trim() -cne "$sha  $expectedName") { throw 'Anonymous checksum file mismatch.' }
} finally { $client.Dispose() }
$manifest = @{ version = $Version; assets = @(@{ name = $expectedName; sha256 = $sha; size = $installer.Length }) } | ConvertTo-Json -Depth 5 -Compress
$body = $notes.Trim() + "`n`n<!-- deskling-update`n$manifest`n-->"
ConfirmReleaseCommit
$result = Api Patch "$repo/releases/$($release.id)" @{ tag_name = "v$Version"; name = "Deskling $Version"; body = $body; prerelease = $false }
if ($result.prerelease -or $result.tag_name -cne "v$Version") { throw 'Stable release confirmation failed.' }
[PSCustomObject]@{ Version = $Version; Commit = $Commit; Installer = $publicPrefix + $expectedName; SHA256 = $sha; Bytes = $installer.Length } | ConvertTo-Json -Compress
