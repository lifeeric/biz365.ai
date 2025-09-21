#!/bin/bash

# Restart deployment to pick up latest code changes
echo "🚀 Restarting Biz365 Backend Deployment..."

# Force a new deployment by updating a deployment marker
echo "Deployment restart triggered at: $(date)" > deployment-marker.txt

# Commit the marker
git add deployment-marker.txt
git commit -m "Trigger deployment restart - $(date)"
git push origin master

echo "✅ Deployment restart triggered!"
echo "⏳ Please wait 2-3 minutes for the deployment to complete"
echo "🔍 Test with: curl https://api.biz365.ai/oauth/debug"
