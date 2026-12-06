# Start both FastAPI backend (SQLite dev mode) and Next.js frontend locally
$apiJob = Start-Job -ScriptBlock {
  Set-Location "d:\estora\apps\api"
  $env:APP_ENV = "development"
  $env:DATABASE_URL = "sqlite:///./estora_dev.db"
  .\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000
}

Write-Host "Started ESTORA API on http://127.0.0.1:8000 (Job $($apiJob.Id))"
Set-Location "d:\estora"
npm.cmd run dev:web
