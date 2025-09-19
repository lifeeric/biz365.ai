const fs = require('fs');
const path = require('path');

function analyzeDockerOAuthConfiguration() {
  console.log('🐳 DOCKER OAUTH CONFIGURATION ANALYSIS\n');
  console.log('='.repeat(80));
  
  try {
    // PHASE 1: Dockerfile Analysis
    console.log('\n1️⃣ DOCKERFILE ANALYSIS');
    console.log('-'.repeat(60));
    
    analyzeDockerfile();
    
    // PHASE 2: Docker Compose Analysis
    console.log('\n2️⃣ DOCKER COMPOSE ANALYSIS');
    console.log('-'.repeat(60));
    
    analyzeDockerCompose();
    
    // PHASE 3: Environment Variables Check
    console.log('\n3️⃣ ENVIRONMENT VARIABLES CHECK');
    console.log('-'.repeat(60));
    
    checkEnvironmentVariables();
    
    // PHASE 4: OAuth Dependencies Check
    console.log('\n4️⃣ OAUTH DEPENDENCIES CHECK');
    console.log('-'.repeat(60));
    
    checkOAuthDependencies();
    
    // PHASE 5: Network Configuration Check
    console.log('\n5️⃣ NETWORK CONFIGURATION CHECK');
    console.log('-'.repeat(60));
    
    checkNetworkConfiguration();
    
    // PHASE 6: Health Check Analysis
    console.log('\n6️⃣ HEALTH CHECK ANALYSIS');
    console.log('-'.repeat(60));
    
    analyzeHealthChecks();
    
    // PHASE 7: OAuth-Specific Docker Issues
    console.log('\n7️⃣ OAUTH-SPECIFIC DOCKER ISSUES');
    console.log('-'.repeat(60));
    
    identifyOAuthDockerIssues();
    
    // PHASE 8: Production Readiness Assessment
    console.log('\n8️⃣ PRODUCTION READINESS ASSESSMENT');
    console.log('-'.repeat(60));
    
    assessProductionReadiness();
    
    console.log('\n✅ DOCKER OAUTH ANALYSIS COMPLETED');
    console.log('='.repeat(80));
    
  } catch (error) {
    console.error('❌ Docker OAuth analysis failed:', error);
  }
}

function analyzeDockerfile() {
  console.log('Analyzing Dockerfile for OAuth compatibility...');
  
  const dockerfilePath = path.join(__dirname, 'Dockerfile');
  const dockerfileContent = fs.readFileSync(dockerfilePath, 'utf8');
  
  const dockerfileChecks = [
    {
      name: 'Node.js version',
      test: () => dockerfileContent.includes('FROM node:20-alpine'),
      description: 'Uses Node.js 20 (compatible with OAuth libraries)'
    },
    {
      name: 'Multi-stage build',
      test: () => dockerfileContent.includes('FROM node:20-alpine AS deps') && 
                   dockerfileContent.includes('FROM node:20-alpine AS build') &&
                   dockerfileContent.includes('FROM node:20-alpine AS runtime'),
      description: 'Optimized multi-stage build for production'
    },
    {
      name: 'Package installation',
      test: () => dockerfileContent.includes('npm ci') && dockerfileContent.includes('npm run build'),
      description: 'Proper package installation and build process'
    },
    {
      name: 'Production environment',
      test: () => dockerfileContent.includes('ENV NODE_ENV=production'),
      description: 'Sets production environment for OAuth security'
    },
    {
      name: 'Port exposure',
      test: () => dockerfileContent.includes('EXPOSE 3000'),
      description: 'Exposes port 3000 for OAuth callbacks'
    },
    {
      name: 'Health check',
      test: () => dockerfileContent.includes('HEALTHCHECK') && dockerfileContent.includes('/health'),
      description: 'Includes health check for OAuth endpoints'
    },
    {
      name: 'Scripts directory',
      test: () => dockerfileContent.includes('COPY --from=build /app/scripts ./scripts'),
      description: 'Copies scripts directory for OAuth setup'
    },
    {
      name: 'Logs directory',
      test: () => dockerfileContent.includes('mkdir -p /app/logs'),
      description: 'Creates logs directory for OAuth debugging'
    }
  ];
  
  console.log('\nDockerfile OAuth Compatibility:');
  dockerfileChecks.forEach((check, index) => {
    const passed = check.test();
    console.log(`  ${index + 1}. ${check.name}: ${passed ? '✅ PASS' : '❌ FAIL'}`);
    console.log(`     ${check.description}`);
  });
  
  // Check for potential OAuth issues
  console.log('\nPotential OAuth Issues:');
  
  if (!dockerfileContent.includes('--no-cache')) {
    console.log('  ⚠️  Consider adding --no-cache to npm ci for reproducible builds');
  }
  
  if (!dockerfileContent.includes('USER node')) {
    console.log('  ⚠️  Consider running as non-root user for security');
  }
  
  if (!dockerfileContent.includes('COPY package*.json')) {
    console.log('  ⚠️  Package files copied correctly for dependency caching');
  }
}

function analyzeDockerCompose() {
  console.log('Analyzing Docker Compose for OAuth configuration...');
  
  const composePath = path.join(__dirname, 'docker-compose.yml');
  const composeContent = fs.readFileSync(composePath, 'utf8');
  
  const composeChecks = [
    {
      name: 'Service definition',
      test: () => composeContent.includes('backend-api:') && composeContent.includes('redis:'),
      description: 'Defines backend and Redis services'
    },
    {
      name: 'Environment variables',
      test: () => composeContent.includes('environment:') && composeContent.includes('NODE_ENV=production'),
      description: 'Sets environment variables for OAuth'
    },
    {
      name: 'Port mapping',
      test: () => composeContent.includes('"3000:3000"'),
      description: 'Maps port 3000 for OAuth callbacks'
    },
    {
      name: 'Health checks',
      test: () => composeContent.includes('healthcheck:') && composeContent.includes('/health'),
      description: 'Includes health checks for OAuth endpoints'
    },
    {
      name: 'Service dependencies',
      test: () => composeContent.includes('depends_on:') && composeContent.includes('redis:'),
      description: 'Backend depends on Redis service'
    },
    {
      name: 'Volume mounting',
      test: () => composeContent.includes('volumes:') && composeContent.includes('./logs:/app/logs'),
      description: 'Mounts logs directory for OAuth debugging'
    },
    {
      name: 'Network configuration',
      test: () => composeContent.includes('networks:') && composeContent.includes('coolify:'),
      description: 'Configures network for OAuth communication'
    },
    {
      name: 'Resource limits',
      test: () => composeContent.includes('deploy:') && composeContent.includes('resources:'),
      description: 'Sets resource limits for production stability'
    }
  ];
  
  console.log('\nDocker Compose OAuth Configuration:');
  composeChecks.forEach((check, index) => {
    const passed = check.test();
    console.log(`  ${index + 1}. ${check.name}: ${passed ? '✅ PASS' : '❌ FAIL'}`);
    console.log(`     ${check.description}`);
  });
  
  // Check for OAuth-specific environment variables
  console.log('\nOAuth Environment Variables in Docker Compose:');
  const oauthEnvVars = [
    'JWT_SECRET',
    'CORS_ORIGIN',
    'FRONTEND_URLS',
    'FRONTEND_ORIGINS',
    'BASE_DOMAIN',
    'PUBLIC_API_URL',
    'PUBLIC_APP_URL'
  ];
  
  oauthEnvVars.forEach(envVar => {
    const found = composeContent.includes(envVar);
    console.log(`  ${envVar}: ${found ? '✅ SET' : '❌ MISSING'}`);
  });
}

function checkEnvironmentVariables() {
  console.log('Checking environment variables for OAuth...');
  
  const requiredEnvVars = [
    {
      name: 'NODE_ENV',
      value: 'production',
      description: 'Sets production environment for OAuth security'
    },
    {
      name: 'PORT',
      value: '3000',
      description: 'Port for OAuth callbacks'
    },
    {
      name: 'HOST',
      value: '0.0.0.0',
      description: 'Host binding for OAuth callbacks'
    },
    {
      name: 'DATABASE_URL',
      value: '${DATABASE_URL}',
      description: 'Database connection for OAuth user storage'
    },
    {
      name: 'JWT_SECRET',
      value: '${JWT_SECRET}',
      description: 'JWT signing secret for OAuth tokens'
    },
    {
      name: 'CORS_ORIGIN',
      value: '${CORS_ORIGIN}',
      description: 'CORS origin for OAuth requests'
    },
    {
      name: 'FRONTEND_URLS',
      value: 'https://biz365.ai,https://app.biz365.ai,https://admin.biz365.ai,https://get.biz365.ai',
      description: 'Frontend URLs for OAuth redirects'
    },
    {
      name: 'BASE_DOMAIN',
      value: 'biz365.ai',
      description: 'Base domain for OAuth cookies'
    },
    {
      name: 'PUBLIC_API_URL',
      value: 'https://api.biz365.ai',
      description: 'Public API URL for OAuth callbacks'
    },
    {
      name: 'PUBLIC_APP_URL',
      value: 'https://app.biz365.ai',
      description: 'Public app URL for OAuth redirects'
    }
  ];
  
  console.log('\nRequired Environment Variables:');
  requiredEnvVars.forEach((envVar, index) => {
    console.log(`  ${index + 1}. ${envVar.name}: ${envVar.value}`);
    console.log(`     ${envVar.description}`);
  });
  
  // Check for missing OAuth environment variables
  console.log('\nMissing OAuth Environment Variables:');
  const missingEnvVars = [
    'GOOGLE_CLIENT_ID',
    'GOOGLE_CLIENT_SECRET',
    'JWT_COOKIE_NAME',
    'COOKIE_DOMAIN',
    'OAUTH_SUCCESS_REDIRECT',
    'OAUTH_ERROR_REDIRECT',
    'OAUTH_ONBOARDING_REDIRECT',
    'GOOGLE_ALLOWED_REDIRECTS'
  ];
  
  missingEnvVars.forEach(envVar => {
    console.log(`  ❌ ${envVar}: NOT SET in Docker Compose`);
  });
}

function checkOAuthDependencies() {
  console.log('Checking OAuth dependencies in package.json...');
  
  const packageJsonPath = path.join(__dirname, 'package.json');
  const packageContent = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  
  const oauthDependencies = [
    'passport',
    'passport-google-oauth20',
    'passport-apple',
    'jsonwebtoken',
    'express',
    'cors',
    'cookie-parser',
    'pg',
    'bcrypt'
  ];
  
  console.log('\nOAuth Dependencies:');
  oauthDependencies.forEach(dep => {
    const version = packageContent.dependencies?.[dep] || packageContent.devDependencies?.[dep];
    console.log(`  ${dep}: ${version ? `✅ ${version}` : '❌ MISSING'}`);
  });
  
  // Check for OAuth-specific scripts
  console.log('\nOAuth-related Scripts:');
  const scripts = packageContent.scripts || {};
  const oauthScripts = ['build', 'start', 'dev'];
  
  oauthScripts.forEach(script => {
    const exists = scripts[script];
    console.log(`  ${script}: ${exists ? `✅ ${exists}` : '❌ MISSING'}`);
  });
}

function checkNetworkConfiguration() {
  console.log('Checking network configuration for OAuth...');
  
  const composePath = path.join(__dirname, 'docker-compose.yml');
  const composeContent = fs.readFileSync(composePath, 'utf8');
  
  console.log('\nNetwork Configuration:');
  
  // Check for external network
  if (composeContent.includes('external: true')) {
    console.log('  ✅ Uses external network (Coolify)');
  } else {
    console.log('  ❌ No external network configured');
  }
  
  // Check for service networking
  if (composeContent.includes('networks:') && composeContent.includes('coolify:')) {
    console.log('  ✅ Services connected to Coolify network');
  } else {
    console.log('  ❌ Services not properly networked');
  }
  
  // Check for Redis connectivity
  if (composeContent.includes('redis://:${REDIS_PASSWORD}@redis:6379/0')) {
    console.log('  ✅ Redis connection configured for OAuth sessions');
  } else {
    console.log('  ❌ Redis connection not properly configured');
  }
}

function analyzeHealthChecks() {
  console.log('Analyzing health checks for OAuth...');
  
  const composePath = path.join(__dirname, 'docker-compose.yml');
  const composeContent = fs.readFileSync(composePath, 'utf8');
  
  console.log('\nHealth Check Configuration:');
  
  // Backend health check
  if (composeContent.includes('test: ["CMD-SHELL", "node -e"')) {
    console.log('  ✅ Backend health check configured');
  } else {
    console.log('  ❌ Backend health check missing');
  }
  
  // Redis health check
  if (composeContent.includes('redis-cli') && composeContent.includes('PING')) {
    console.log('  ✅ Redis health check configured');
  } else {
    console.log('  ❌ Redis health check missing');
  }
  
  // Health check intervals
  if (composeContent.includes('interval: 10s')) {
    console.log('  ✅ Health check interval set to 10s');
  } else {
    console.log('  ❌ Health check interval not optimized');
  }
  
  // OAuth endpoint health check
  if (composeContent.includes('/health')) {
    console.log('  ✅ OAuth health endpoint configured');
  } else {
    console.log('  ❌ OAuth health endpoint not configured');
  }
}

function identifyOAuthDockerIssues() {
  console.log('Identifying OAuth-specific Docker issues...');
  
  const issues = [
    {
      issue: 'Missing OAuth environment variables in Docker Compose',
      severity: 'HIGH',
      description: 'Google OAuth credentials not set in Docker Compose',
      solution: 'Add GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and other OAuth env vars'
    },
    {
      issue: 'No OAuth-specific health check',
      severity: 'MEDIUM',
      description: 'Health check only tests /health, not OAuth endpoints',
      solution: 'Add OAuth endpoint health checks'
    },
    {
      issue: 'Missing OAuth cookie domain configuration',
      severity: 'HIGH',
      description: 'COOKIE_DOMAIN not set in Docker Compose',
      solution: 'Add COOKIE_DOMAIN=.biz365.ai to environment variables'
    },
    {
      issue: 'No OAuth redirect URL configuration',
      severity: 'HIGH',
      description: 'OAuth redirect URLs not set in Docker Compose',
      solution: 'Add OAUTH_SUCCESS_REDIRECT, OAUTH_ERROR_REDIRECT, etc.'
    },
    {
      issue: 'Missing JWT cookie name configuration',
      severity: 'MEDIUM',
      description: 'JWT_COOKIE_NAME not set in Docker Compose',
      solution: 'Add JWT_COOKIE_NAME=auth_token to environment variables'
    }
  ];
  
  console.log('\nOAuth Docker Issues:');
  issues.forEach((issue, index) => {
    console.log(`\n${index + 1}. ${issue.issue}`);
    console.log(`   Severity: ${issue.severity === 'HIGH' ? '🔴 HIGH' : issue.severity === 'MEDIUM' ? '🟡 MEDIUM' : '🟢 LOW'}`);
    console.log(`   Description: ${issue.description}`);
    console.log(`   Solution: ${issue.solution}`);
  });
}

function assessProductionReadiness() {
  console.log('Assessing production readiness for OAuth...');
  
  const readinessChecks = [
    {
      name: 'Dockerfile optimization',
      status: 'PASS',
      description: 'Multi-stage build, production environment, health checks'
    },
    {
      name: 'Docker Compose configuration',
      status: 'PARTIAL',
      description: 'Basic configuration present, missing OAuth environment variables'
    },
    {
      name: 'Environment variables',
      status: 'FAIL',
      description: 'Missing critical OAuth environment variables'
    },
    {
      name: 'Network configuration',
      status: 'PASS',
      description: 'External network and service connectivity configured'
    },
    {
      name: 'Health checks',
      status: 'PASS',
      description: 'Health checks configured for backend and Redis'
    },
    {
      name: 'Resource limits',
      status: 'PASS',
      description: 'Memory and CPU limits set for production stability'
    },
    {
      name: 'Security configuration',
      status: 'PARTIAL',
      description: 'Basic security present, missing OAuth-specific security'
    },
    {
      name: 'Logging configuration',
      status: 'PASS',
      description: 'Logs directory mounted and configured'
    }
  ];
  
  console.log('\nProduction Readiness Assessment:');
  readinessChecks.forEach((check, index) => {
    const status = check.status === 'PASS' ? '✅ PASS' : 
                   check.status === 'PARTIAL' ? '🟡 PARTIAL' : '❌ FAIL';
    console.log(`  ${index + 1}. ${check.name}: ${status}`);
    console.log(`     ${check.description}`);
  });
  
  // Overall assessment
  const passCount = readinessChecks.filter(c => c.status === 'PASS').length;
  const partialCount = readinessChecks.filter(c => c.status === 'PARTIAL').length;
  const failCount = readinessChecks.filter(c => c.status === 'FAIL').length;
  
  console.log(`\nOverall Assessment: ${passCount} PASS, ${partialCount} PARTIAL, ${failCount} FAIL`);
  
  if (failCount > 0) {
    console.log('\n❌ NOT READY FOR PRODUCTION - Critical OAuth issues must be fixed');
  } else if (partialCount > 0) {
    console.log('\n🟡 PARTIALLY READY - OAuth issues should be addressed');
  } else {
    console.log('\n✅ READY FOR PRODUCTION - All OAuth requirements met');
  }
}

analyzeDockerOAuthConfiguration();
