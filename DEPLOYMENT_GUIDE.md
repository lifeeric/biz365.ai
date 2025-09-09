# 🚀 Coolify CI/CD Deployment Guide
## Contabo VPS: 147.93.155.38

### 📋 **Prerequisites**
- Coolify installed on VPS
- Domain configured (biz365.ai)
- SSL certificates ready
- Database setup (PostgreSQL)

---

## 🏗️ **Project Architecture**

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Landing Page  │    │  Admin Dashboard│    │  User Dashboard │    │   Backend API   │
│  (React/Vite)   │    │   (React/Vite)  │    │   (React/Vite)  │    │ (Node.js/TS)    │
│                 │    │                 │    │                 │    │                 │
│ landing.biz365.ai│    │ admin.biz365.ai │    │ app.biz365.ai   │    │ api.biz365.ai   │
│ Port: 80        │    │ Port: 3000      │    │ Port: 80        │    │ Port: 3000      │
└─────────────────┘    └─────────────────┘    └─────────────────┘    └─────────────────┘
```

---

## 🔧 **Deployment Steps**

### **1. Backend API Deployment**
```bash
# Repository: https://github.com/BhavinMali18/backend.git
# Port: 3000
# Health Check: /health
```

**Environment Variables:**
```env
NODE_ENV=production
PORT=3000
DATABASE_URL=postgresql://user:pass@db:5432/corenations
JWT_SECRET=your-jwt-secret
JWT_REFRESH_SECRET=your-refresh-secret
CORS_ORIGINS=https://corenations.com,https://admin.corenations.com,https://app.corenations.com
```

### **2. Landing Page Deployment**
```bash
# Repository: https://github.com/BhavinMali18/landingpage.git
# Port: 80
# Health Check: /healthz
```

**Environment Variables:**
```env
NODE_ENV=production
VITE_API_URL=https://api.corenations.com
VITE_APP_NAME=CoreNations
```

### **3. Admin Dashboard Deployment**
```bash
# Repository: https://github.com/BhavinMali18/admin-core.git
# Port: 3000
# Health Check: /healthz
```

**Environment Variables:**
```env
NODE_ENV=production
VITE_API_URL=https://api.corenations.com
VITE_APP_NAME=CoreNations Admin
```

### **4. User Dashboard Deployment**
```bash
# Repository: https://github.com/BhavinMali18/userdashbord.git
# Port: 80
# Health Check: /healthz
```

**Environment Variables:**
```env
NODE_ENV=production
VITE_API_URL=https://api.corenations.com
VITE_APP_NAME=CoreNations Dashboard
```

---

## 🌐 **Domain Configuration**

### **DNS Records:**
```
A    corenations.com        → 147.93.155.38
A    admin.corenations.com  → 147.93.155.38
A    app.corenations.com    → 147.93.155.38
A    api.corenations.com    → 147.93.155.38
```

### **SSL Certificates:**
- Use Let's Encrypt through Coolify
- Enable automatic renewal
- Force HTTPS redirect

---

## 🔄 **CI/CD Workflow**

### **Automatic Deployment Triggers:**
1. **Push to main branch** → Auto-deploy
2. **Pull Request merge** → Auto-deploy
3. **Manual deployment** → On-demand

### **Deployment Process:**
1. **Build Phase:**
   - Install dependencies
   - Run tests (if configured)
   - Build application

2. **Deploy Phase:**
   - Create Docker image
   - Deploy to VPS
   - Health check validation
   - Traffic routing

3. **Post-Deploy:**
   - Database migrations (Backend)
   - Cache invalidation
   - Monitoring alerts

---

## 📊 **Monitoring & Health Checks**

### **Health Endpoints:**
- Backend: `https://api.corenations.com/health`
- Landing: `https://corenations.com/healthz`
- Admin: `https://admin.corenations.com/healthz`
- User Dashboard: `https://app.corenations.com/healthz`

### **Monitoring Setup:**
- Uptime monitoring
- Performance metrics
- Error tracking
- Log aggregation

---

## 🗄️ **Database Setup**

### **PostgreSQL Configuration:**
```sql
-- Create database
CREATE DATABASE corenations;

-- Create user
CREATE USER corenations_user WITH PASSWORD 'secure_password';

-- Grant permissions
GRANT ALL PRIVILEGES ON DATABASE corenations TO corenations_user;
```

### **Database Migrations:**
```bash
# Run migrations after backend deployment
npm run migrate
```

---

## 🔐 **Security Configuration**

### **Environment Security:**
- Use Coolify secrets for sensitive data
- Enable HTTPS everywhere
- Configure CORS properly
- Set up rate limiting

### **Firewall Rules:**
```bash
# Allow only necessary ports
ufw allow 22    # SSH
ufw allow 80    # HTTP
ufw allow 443   # HTTPS
ufw enable
```

---

## 🚨 **Troubleshooting**

### **Common Issues:**

1. **Build Failures:**
   - Check Node.js version compatibility
   - Verify all dependencies are installed
   - Review build logs in Coolify

2. **Health Check Failures:**
   - Verify health endpoints are accessible
   - Check application startup time
   - Review container logs

3. **Database Connection Issues:**
   - Verify DATABASE_URL format
   - Check network connectivity
   - Review database permissions

### **Log Locations:**
- Coolify Dashboard → Applications → Logs
- Container logs: `docker logs <container_id>`
- Application logs: Inside container `/app/logs`

---

## 📈 **Performance Optimization**

### **Frontend Optimizations:**
- Enable gzip compression
- Set proper cache headers
- Optimize images and assets
- Use CDN for static assets

### **Backend Optimizations:**
- Enable connection pooling
- Implement caching strategies
- Monitor database performance
- Use PM2 for process management

---

## 🔄 **Backup Strategy**

### **Database Backups:**
```bash
# Daily automated backups
pg_dump biz365 > backup_$(date +%Y%m%d).sql
```

### **Application Backups:**
- Coolify automatic backups
- Docker image backups
- Configuration backups

---

## 📞 **Support & Maintenance**

### **Regular Maintenance:**
- Weekly security updates
- Monthly dependency updates
- Quarterly performance reviews
- Annual security audits

### **Emergency Contacts:**
- Coolify Support: [Coolify Documentation](https://coolify.io/docs)
- VPS Support: Contabo Support Portal
- Application Issues: Development Team

---

## ✅ **Deployment Checklist**

- [ ] Coolify installed and configured
- [ ] All repositories cloned and configured
- [ ] Environment variables set
- [ ] Database created and migrated
- [ ] DNS records configured
- [ ] SSL certificates issued
- [ ] Health checks passing
- [ ] Monitoring configured
- [ ] Backup strategy implemented
- [ ] Security measures in place

---

**🎉 Ready for deployment! Follow this guide step by step for a successful CI/CD setup.**
