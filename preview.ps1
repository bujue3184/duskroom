# 零依赖本地预览：用 PowerShell 自带 HttpListener 起一个静态服务。
# 用法：pwsh -File preview.ps1 [-Port 8123] [-Root <目录>]
param([int]$Port = 8123, [string]$Root = $PSScriptRoot)
$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path -LiteralPath $Root).Path
$mime = @{
  '.html'='text/html; charset=utf-8'; '.htm'='text/html; charset=utf-8';
  '.js'='text/javascript; charset=utf-8'; '.mjs'='text/javascript; charset=utf-8';
  '.css'='text/css; charset=utf-8'; '.json'='application/json; charset=utf-8';
  '.webp'='image/webp'; '.png'='image/png'; '.jpg'='image/jpeg'; '.jpeg'='image/jpeg';
  '.gif'='image/gif'; '.svg'='image/svg+xml'; '.ico'='image/x-icon';
  '.bin'='application/octet-stream'; '.wasm'='application/wasm';
  '.mp3'='audio/mpeg'; '.ogg'='audio/ogg'; '.woff'='font/woff'; '.woff2'='font/woff2';
  '.txt'='text/plain; charset=utf-8'; '.md'='text/plain; charset=utf-8';
}
$listener = [System.Net.HttpListener]::new()
$listener.Prefixes.Add("http://127.0.0.1:$Port/")
$listener.Start()
Write-Host "Preview running at http://127.0.0.1:$Port/  (root: $Root)"
Write-Host "Press Ctrl+C to stop."
try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $req = $ctx.Request; $res = $ctx.Response
    try {
      $rel = [Uri]::UnescapeDataString($req.Url.AbsolutePath).TrimStart('/')
      if ([string]::IsNullOrEmpty($rel)) { $rel = 'index.html' }
      $full = [IO.Path]::GetFullPath([IO.Path]::Combine($Root, $rel))
      if (-not $full.StartsWith($Root, [StringComparison]::OrdinalIgnoreCase)) { $res.StatusCode = 403; $res.Close(); continue }
      if ([IO.Directory]::Exists($full)) { $full = [IO.Path]::Combine($full, 'index.html') }
      if (-not [IO.File]::Exists($full)) { $res.StatusCode = 404; $res.Close(); continue }
      $ext = [IO.Path]::GetExtension($full).ToLowerInvariant()
      $res.ContentType = if ($mime.ContainsKey($ext)) { $mime[$ext] } else { 'application/octet-stream' }
      $bytes = [IO.File]::ReadAllBytes($full)
      $res.ContentLength64 = $bytes.Length
      $res.OutputStream.Write($bytes, 0, $bytes.Length)
      $res.Close()
    } catch {
      try { $res.StatusCode = 500; $res.Close() } catch {}
    }
  }
} finally { $listener.Stop() }