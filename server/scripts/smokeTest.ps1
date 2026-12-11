<#
  End-to-end smoke test for a RUNNING local server (npm run dev) using the admin account
  from server/.env. It makes real PageSpeed calls and creates test data (an audit, a lead,
  a proposal and a staff user) in the configured database, so use a development database.

  Usage (from the server folder):  .\scripts\smokeTest.ps1
#>
$ErrorActionPreference = 'Stop'
$envFile = Join-Path $PSScriptRoot '..\.env'
$adminEmail = ((Get-Content $envFile | Where-Object { $_ -like 'ADMIN_EMAIL=*' }) -split '=', 2)[1]
$adminPassword = ((Get-Content $envFile | Where-Object { $_ -like 'ADMIN_PASSWORD=*' }) -split '=', 2)[1]
$base = 'http://localhost:5000/api'
$failures = 0

function Call($method, $path, $body, $headers = @{}) {
  $request = @{ Method = $method; Uri = "$base$path"; Headers = $headers; UseBasicParsing = $true }
  if ($body) { $request.Body = ($body | ConvertTo-Json -Depth 8); $request.ContentType = 'application/json' }
  try {
    $r = Invoke-WebRequest @request
    return @{ s = [int]$r.StatusCode; j = ($r.Content | ConvertFrom-Json) }
  } catch {
    $resp = $_.Exception.Response
    $text = ''
    if ($resp) { $text = (New-Object IO.StreamReader($resp.GetResponseStream())).ReadToEnd() }
    $json = $null
    try { $json = $text | ConvertFrom-Json } catch {}
    return @{ s = [int]$resp.StatusCode; j = $json }
  }
}

function Check($name, $actual, $expected) {
  if ("$actual" -eq "$expected") { Write-Host "PASS  $name" -ForegroundColor Green }
  else { Write-Host "FAIL  $name (expected $expected, got $actual)" -ForegroundColor Red; $script:failures++ }
}

Check 'admin stats without token -> 401' (Call GET '/admin/stats').s 401
Check 'wrong password -> 401' (Call POST '/auth/login' @{ email = $adminEmail; password = 'definitely-wrong-1' }).s 401
$login = Call POST '/auth/login' @{ email = $adminEmail; password = $adminPassword }
Check 'admin login -> 200' $login.s 200
Check 'admin role' $login.j.data.user.role 'admin'
$admin = @{ Authorization = "Bearer $($login.j.data.token)" }
Check 'session check -> 200' (Call GET '/auth/me' $null $admin).s 200

$audit = Call POST '/audits' @{ websiteUrl = 'https://example.com'; device = 'desktop' }
Check 'create audit -> 201' $audit.s 201
Check 'audit completed' $audit.j.data.status 'completed'
$auditId = $audit.j.data._id
Check 'private URL rejected -> 400' (Call POST '/audits' @{ websiteUrl = 'http://127.0.0.1:5000' }).s 400

Check 'lead without consent -> 400' (Call POST '/leads' @{ email = 'jane@acme.test'; audit = $auditId }).s 400
Check 'lead with status field -> 400' (Call POST '/leads' @{ email = 'jane@acme.test'; audit = $auditId; consent = $true; status = 'won' }).s 400
$lead = Call POST '/leads' @{ email = 'jane@acme.test'; name = 'Jane Doe'; businessName = 'Acme'; audit = $auditId; consent = $true }
Check 'lead created -> 201' $lead.s 201
$leadId = $lead.j.data._id
$again = Call POST '/leads' @{ email = 'jane@acme.test'; audit = $auditId; consent = $true }
Check 'duplicate request returns same lead' $again.j.data._id $leadId

$detail = Call GET "/admin/leads/$leadId" $null $admin
Check 'lead detail -> 200' $detail.s 200
Check 'new lead status' $detail.j.data.lead.status 'new'
Check 'lead is linked to audit' $detail.j.data.audit._id $auditId
Check 'dashboard counts the lead' ((Call GET '/admin/stats' $null $admin).j.data.totalLeads -ge 1) $true
Check 'audit list -> 200' (Call GET '/admin/audits?limit=5' $null $admin).s 200

Check 'update status -> contacted' (Call PATCH "/admin/leads/$leadId" @{ status = 'contacted' } $admin).j.data.lead.status 'contacted'
Check 'invalid status -> 400' (Call PATCH "/admin/leads/$leadId" @{ status = 'qualified' } $admin).s 400
$note = Call POST "/admin/leads/$leadId/notes" @{ body = 'Called, wants a quote.' } $admin
Check 'add note -> 201' $note.s 201
Check 'note records author' $note.j.data.lead.notes[0].authorName $login.j.data.user.name

$titles = @($detail.j.data.audit.findings | Where-Object { $_.score -lt 0.9 } | Select-Object -First 3 | ForEach-Object { $_.title })
$proposal = Call POST "/admin/leads/$leadId/proposals" @{ findingTitles = $titles } $admin
Check 'proposal draft -> 201' $proposal.s 201
$p = $proposal.j.data
$edit = @{
  title = $p.title; clientName = $p.clientName; businessName = $p.businessName; websiteUrl = $p.websiteUrl
  objectives = @($p.objectives); deliverables = @($p.deliverables); timeline = $p.timeline
  currency = 'USD'; assumptions = $p.assumptions
  services = @($p.services | ForEach-Object { @{ name = $_.name; description = $_.description; estimatedCost = 999 } })
}
$saved = Call PUT "/admin/proposals/$($p._id)" $edit $admin
Check 'proposal edit -> 200' $saved.s 200
Check 'edited budget is totalled' $saved.j.data.totalEstimate (999 * @($p.services).Count)
$pdfPath = Join-Path ([IO.Path]::GetTempPath()) 'nexora-smoke-proposal.pdf'
Invoke-WebRequest -Uri "$base/admin/proposals/$($p._id)/pdf" -Headers $admin -OutFile $pdfPath -UseBasicParsing
Check 'proposal PDF header' ([Text.Encoding]::ASCII.GetString((Get-Content $pdfPath -Encoding Byte -TotalCount 5))) '%PDF-'
Check 'proposal PDF without token -> 401' (Call GET "/admin/proposals/$($p._id)/pdf").s 401

$staffEmail = "staff.$([guid]::NewGuid().ToString('N').Substring(0,8))@nexora.test"
$staffPassword = 'a-long-staff-password-1'
Check 'admin creates staff -> 201' (Call POST '/admin/team' @{ name = 'Sam Staff'; email = $staffEmail; password = $staffPassword } $admin).s 201
$staffLogin = Call POST '/auth/login' @{ email = $staffEmail; password = $staffPassword }
$staff = @{ Authorization = "Bearer $($staffLogin.j.data.token)" }
Check 'staff role' $staffLogin.j.data.user.role 'staff'
Check 'staff can list leads -> 200' (Call GET '/admin/leads' $null $staff).s 200
Check 'staff cannot create team -> 403' (Call POST '/admin/team' @{ name = 'X Y'; email = 'x@y.co'; password = 'another-long-password-1' } $staff).s 403
Check 'staff cannot delete lead -> 403' (Call DELETE "/admin/leads/$leadId" $null $staff).s 403
$assigned = Call PATCH "/admin/leads/$leadId" @{ assignedTo = $staffLogin.j.data.user.id } $admin
Check 'assign lead to staff' $assigned.j.data.lead.assignedTo.email $staffEmail

if ($failures -gt 0) { Write-Host "`n$failures check(s) failed." -ForegroundColor Red; exit 1 }
Write-Host "`nAll checks passed." -ForegroundColor Green
