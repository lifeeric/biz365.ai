# 🔧 Dashboard Deployment Fix - Vite Not Found

## 🐛 **Problem**

Dashboard deployment failed with error:
```
sh: vite: not found
exit code: 127
```

---

## 🔍 **Root Cause**

The Dockerfile was using `NODE_ENV=production` during the dependency installation stage, which caused `npm ci` to skip devDependencies including `vite`.

**Chain of events:**
1. Coolify sets `NODE_ENV=production` as build argument
2. `npm ci` runs with `NODE_ENV=production`
3. npm skips devDependencies (vite, @vitejs/plugin-react, etc.)
4. `npm run build` tries to run `vite build`
5. **Error**: `vite: not found` ❌

---

## ✅ **Solution Applied**

**File:** `dashboard/Dockerfile.production`

**Changed the deps stage to use `NODE_ENV=development`:**

```dockerfile
# Dependencies stage
FROM base AS deps
WORKDIR /app

# Copy package files
COPY package.json package-lock.json* ./

# Install dependencies (including dev dependencies for build)
# Set NODE_ENV=development to ensure devDependencies are installed (vite, etc.)
ENV NODE_ENV=development  # ← ADDED THIS LINE
RUN npm ci --audit --fund=false && \
    npm audit fix --audit-level=moderate || true && \
    npm cache clean --force
```

**Why this works:**
- ✅ `ENV NODE_ENV=development` in deps stage ensures ALL dependencies are installed
- ✅ Build tools (vite, etc.) are available during build
- ✅ Builder stage still gets all the dependencies
- ✅ Final runtime stage uses nginx (no Node.js dependencies needed)

---

## 🏗️ **Multi-Stage Build Explanation**

Your Dockerfile has 4 stages:

### **Stage 1: base**
```dockerfile
FROM node:20-alpine AS base
# Just sets up the base image
```

### **Stage 2: deps** (FIXED HERE)
```dockerfile
FROM base AS deps
ENV NODE_ENV=development  # ← FIX: Install ALL dependencies
RUN npm ci
# Installs: dependencies + devDependencies (vite, etc.)
```

### **Stage 3: builder**
```dockerfile
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
RUN npm run build  # ← Now vite is available!
# Builds the React app using vite
```

### **Stage 4: runner** (Production)
```dockerfile
FROM nginx:1.25-alpine AS runner
COPY --from=builder /app/dist /usr/share/nginx/html
# Serves static files via nginx
# No Node.js dependencies needed here
```

---

## 📋 **What Changed**

**Before:**
```dockerfile
FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci  # ← Skips devDependencies when NODE_ENV=production
```

**After:**
```dockerfile
FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
ENV NODE_ENV=development  # ← Ensures devDependencies are installed
RUN npm ci  # ← Now installs vite and all build tools
```

---

## ✅ **Expected Results**

After redeploying with this fix:

1. ✅ `npm ci` installs ALL dependencies (including vite)
2. ✅ `npm run build` successfully runs `vite build`
3. ✅ Build completes and creates `/dist` folder
4. ✅ Nginx serves the built static files
5. ✅ **Deployment succeeds!**

---

## 🚀 **Deployment Steps**

### **Step 1: Changes Already Pushed**
- ✅ Fixed Dockerfile committed
- ✅ Pushed to GitHub
- ✅ Ready for Coolify to pull

### **Step 2: Redeploy Dashboard**
1. Go to Coolify
2. Find Dashboard service
3. Click "Redeploy"
4. Watch the logs

### **Step 3: Verify Build**
Look for these lines in deployment logs:
```
✅ added 305 packages (should include vite)
✅ npm run build (should succeed)
✅ vite build (should complete)
✅ Build completed successfully
```

---

## 🐛 **Why This Happened**

### **The NODE_ENV Trap:**

`NODE_ENV` affects npm behavior:

| NODE_ENV | npm ci behavior | Result |
|----------|----------------|--------|
| `production` | Skips devDependencies | ❌ No vite, build fails |
| `development` | Installs ALL dependencies | ✅ Has vite, build succeeds |
| Not set | Installs ALL dependencies | ✅ Has vite, build succeeds |

**Best Practice for Docker:**
- Use `development` for build stages
- Use `production` for runtime stages
- Separate build and runtime environments

---

## 📊 **Build Stages Summary**

```
Stage 1 (base):       Node.js 20 Alpine
                      ↓
Stage 2 (deps):       NODE_ENV=development ← FIX HERE
                      Install ALL dependencies
                      Including vite, @vitejs/plugin-react, etc.
                      ↓
Stage 3 (builder):    Copy deps from stage 2
                      Run vite build ← Now has vite!
                      Create /dist folder
                      ↓
Stage 4 (runner):     Nginx Alpine
                      Copy /dist from stage 3
                      Serve static files
                      ← No Node.js, no dependencies, just nginx
```

---

## 🎯 **Status**

### **Before Fix:**
- ❌ Dashboard deployment failing
- ❌ Error: `vite: not found`
- ❌ Build stage incomplete

### **After Fix:**
- ✅ Dockerfile updated
- ✅ devDependencies will be installed
- ✅ vite will be available during build
- ✅ Build should succeed
- ✅ Changes committed and pushed
- ✅ Ready to redeploy

---

## 🧪 **Testing**

After redeployment, check logs for:

```bash
# Should see these in deployment logs:

✅ Step: [deps 3/3] RUN npm ci
   added 305 packages  # Should include vite

✅ Step: [builder 4/4] RUN npm run build
   > vite build
   ✓ built in 15s

✅ Build completed successfully
```

---

## 📝 **Additional Notes**

### **Why Multi-Stage Builds?**
- **Smaller images**: Final image only has built files, not source code
- **Security**: No build tools in production
- **Performance**: Faster deployment, smaller download
- **Separation**: Clear separation of build vs runtime

### **Coolify Warning About NODE_ENV**
Coolify shows this warning:
```
⚠️ Build-time environment variable warning: NODE_ENV=production
Issue: Skips devDependencies installation
```

**This is expected!** We handle it by:
1. Setting `ENV NODE_ENV=development` in deps stage
2. Overriding Coolify's build-time variable
3. Ensuring vite is installed

---

## 🎉 **Summary**

**Problem:** Dashboard build failing - vite not found  
**Cause:** NODE_ENV=production skips devDependencies  
**Fix:** Set ENV NODE_ENV=development in deps stage  
**Status:** ✅ Fixed, committed, and pushed  
**Action:** Redeploy dashboard in Coolify  

**Dashboard deployment should now succeed!** 🚀
