#!/bin/bash
# OAuth Health Check Script for Docker

# Check if the application is running
if ! curl -f http://localhost:3000/health > /dev/null 2>&1; then
  echo "❌ Health endpoint not responding"
  exit 1
fi

# Check if OAuth status endpoint is working
if ! curl -f http://localhost:3000/oauth/status > /dev/null 2>&1; then
  echo "❌ OAuth status endpoint not responding"
  exit 1
fi

# Check if OAuth initiation endpoint is working
if ! curl -f http://localhost:3000/oauth/google > /dev/null 2>&1; then
  echo "❌ OAuth initiation endpoint not responding"
  exit 1
fi


# Check if OAuth cookie headers are present
if ! curl -I http://localhost:3000/oauth/google 2>/dev/null | grep -i "set-cookie" > /dev/null; then
  echo "❌ OAuth cookie headers not present"
  exit 1
fi

echo "✅ OAuth cookie headers present"

echo "✅ OAuth health check passed"
exit 0
