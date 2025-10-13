# 🔧 HOW TO RESTART DOCKER COMPOSE ON WINDOWS

## Method 1: Using Docker Desktop (Easiest)

1. **Open Docker Desktop** (should be running in your system tray)
2. **Go to Containers** tab on the left
3. **Find your containers** (backend, redis, etc.)
4. **Click the Stop button** (square icon) for each container
5. **Wait for them to stop**
6. **Click the Start button** (play icon) to restart them

## Method 2: Using PowerShell/Command Line

### Step 1: Open PowerShell
- Press `Win + X`
- Select "Windows PowerShell" or "Terminal"

### Step 2: Navigate to Backend Directory
```powershell
cd C:\Users\beyon\OneDrive\Desktop\GANESHWORK2\backend
```

### Step 3: Stop Containers
```powershell
docker-compose down
```

### Step 4: Start Containers with Rebuild
```powershell
docker-compose up -d --build
```

### Step 5: Check Container Status
```powershell
docker-compose ps
```

### Step 6: View Logs (Optional)
```powershell
docker-compose logs -f
```
Press `Ctrl+C` to stop viewing logs

## Method 3: Full Clean Restart

If you need to clear everything and start fresh:

```powershell
# Stop and remove containers
docker-compose down

# Remove volumes (WARNING: This deletes data!)
docker-compose down -v

# Rebuild and start
docker-compose up -d --build
```

## Quick Restart Command

```powershell
docker-compose restart
```

## Check if Docker is Running

```powershell
docker ps
```

If you see "Error response from daemon: open //./pipe/dockerDesktopLinuxEngine", it means:
- Docker Desktop is not running
- Start Docker Desktop from Start Menu
- Wait for it to fully start (whale icon in system tray turns steady)

## Troubleshooting

### Docker Desktop Not Opening?
1. Check Task Manager (`Ctrl+Shift+Esc`)
2. Look for "Docker Desktop" in processes
3. If found, end task and restart
4. If not found, launch from Start Menu

### Port Already in Use?
```powershell
# Find what's using the port
netstat -ano | findstr :3000

# Kill the process (replace PID with actual process ID)
taskkill /PID <PID> /F
```

## After Restart

1. Wait 10-15 seconds for services to fully start
2. Check logs: `docker-compose logs backend`
3. Test: Visit https://api.biz365.ai/health

---

# 🔍 YOUR CURRENT OAUTH ISSUE

Based on the error logs, you're experiencing **"state_mismatch"** errors. This happens when:

1. User clicks "Continue with Google"
2. Gets redirected to Google
3. Comes back but session/state is lost
4. Backend can't verify the OAuth callback

## The Fix

I'll update the OAuth handler to better handle signup vs signin flow.
