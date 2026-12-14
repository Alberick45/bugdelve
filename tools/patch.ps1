param([string]$File, [string]$Spec)
# Applies blocks of  <<<<\nOLD\n====\nNEW\n>>>>  to a file (exact, must match once).
$t = [IO.File]::ReadAllText($File).Replace("`r`n","`n")
$s = [IO.File]::ReadAllText($Spec).Replace("`r`n","`n")
$ms = [regex]::Matches($s, '(?s)<<<<\n(.*?)\n====\n(.*?)\n>>>>')
$ok = 0
foreach ($m in $ms) {
  $old = $m.Groups[1].Value; $new = $m.Groups[2].Value
  $idx = $t.IndexOf($old)
  if ($idx -lt 0) { Write-Host ("MISSING: " + $old.Substring(0, [Math]::Min(70, $old.Length))); continue }
  $t = $t.Substring(0, $idx) + $new + $t.Substring($idx + $old.Length); $ok++
}
[IO.File]::WriteAllText($File, $t, (New-Object Text.UTF8Encoding($false)))
Write-Host "$ok/$($ms.Count) patches applied to $File"