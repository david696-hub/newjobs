# Add firewall rules to allow incoming traffic for dev servers (Windows PowerShell)
# Run as Administrator

param(
    [switch]$Remove
)

function ensure-rule {
    param($name, $port)
    $existing = Get-NetFirewallRule -DisplayName $name -ErrorAction SilentlyContinue
    if ($Remove) {
        if ($existing) {
            Write-Host "Removing firewall rule: $name"
            Remove-NetFirewallRule -DisplayName $name
        } else {
            Write-Host "No existing rule named $name to remove"
        }
        return
    }

    if ($existing) {
        Write-Host "Firewall rule already exists: $name"
    } else {
        Write-Host "Creating firewall rule: $name (port $port)"
        New-NetFirewallRule -DisplayName $name -Direction Inbound -LocalPort $port -Protocol TCP -Action Allow
    }
}

# Common dev ports used by this project
ensure-rule -name "JobPortal Vite 5173" -port 5173
ensure-rule -name "JobPortal Backend 5000" -port 5000
# If you run coturn locally, uncomment the following two lines to open TURN ports
# ensure-rule -name "JobPortal TURN 3478 TCP" -port 3478
# ensure-rule -name "JobPortal TURN 3478 UDP" -port 3478

Write-Host "Firewall rules updated. Use -Remove to remove these rules."