# Duskroom 一键本地预览（零依赖，Windows PowerShell）
# 用法：irm https://raw.githubusercontent.com/bujue3184/duskroom/main/install.ps1 | iex
$ErrorActionPreference = 'Stop'
$zip  = Join-Path $env:TEMP 'duskroom.zip'
$dest = Join-Path $env:TEMP 'duskroom'
$root = Join-Path $dest 'duskroom-main'

Write-Host '==> 下载 Duskroom ...'
Invoke-WebRequest 'https://github.com/bujue3184/duskroom/archive/refs/heads/main.zip' -OutFile $zip -UseBasicParsing
if (Test-Path $dest) { Remove-Item $dest -Recurse -Force }
Expand-Archive -LiteralPath $zip -DestinationPath $dest -Force

# 找一个空闲端口
$port = 0
foreach ($p in 8123..8140) {
  $busy = Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue
  if (-not $busy) { $port = $p; break }
}
if (-not $port) { throw '8123-8140 端口都被占用，请手动指定。' }

Write-Host "==> 启动预览 http://127.0.0.1:$port/"
Start-Process pwsh -ArgumentList '-NoProfile','-File',(Join-Path $root 'preview.ps1'),'-Port',$port,'-Root',$root -WindowStyle Hidden
Start-Sleep -Seconds 2
Start-Process "http://127.0.0.1:$port/"
Write-Host "==> 完成。关闭预览窗口或结束对应 pwsh 进程即可停止服务。"