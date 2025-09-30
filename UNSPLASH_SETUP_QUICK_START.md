# 🚀 Unsplash Auto-Suggest - Quick Start

## ⚡ **Setup in 3 Steps**

### **Step 1: Get API Key**
1. Go to https://unsplash.com/developers
2. Sign up / Log in
3. Create a new application
4. Copy your **Access Key**

### **Step 2: Add to Environment**
Add to your `.env` file:
```bash
UNSPLASH_ACCESS_KEY=your_access_key_here
```

### **Step 3: Test It**
```bash
# Restart your backend server
npm run dev

# Test the endpoint
curl "http://localhost:5000/api/unsplash/suggest?title=Coffee%20Sale&count=12" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

---

## 🎯 **How to Use**

### **Frontend Implementation**

When user types a campaign title, automatically fetch suggested images:

```javascript
// API Call
const response = await fetch(
  `/api/unsplash/suggest?title=${encodeURIComponent(campaignTitle)}&count=12`
);
const { data } = await response.json();
const images = data.photos;

// Display images
images.forEach(photo => {
  console.log(photo.urls.regular); // Image URL
  console.log(photo.user.name);    // Photographer name
});
```

### **Example Titles & Results**

| Campaign Title | Extracted Keywords | Result |
|----------------|-------------------|--------|
| "Summer Coffee Sale" | coffee, summer, sale | ☕ Coffee & summer-themed images |
| "Buy 1 Get 1 Free Pizza" | pizza, free, buy | 🍕 Pizza and food images |
| "Weekend Shopping Discount" | shopping, weekend, discount | 🛍️ Shopping and retail images |
| "New Year Special Offer" | special, offer, new | 🎉 Celebration and party images |

---

## 🔥 **Features**

✅ **Automatic keyword extraction** - Extracts relevant keywords from any title  
✅ **Smart prioritization** - Focuses on campaign-relevant words  
✅ **High-quality images** - All from Unsplash's professional collection  
✅ **Landscape orientation** - Perfect for campaign banners  
✅ **Duplicate removal** - Clean, unique results  
✅ **Fallback search** - Uses full title if keywords don't match  

---

## 📱 **API Endpoint**

```
GET /api/unsplash/suggest?title={campaign_title}&count={number}
```

**Parameters:**
- `title` (required): Campaign title (e.g., "Summer Sale")
- `count` (optional): Number of images (1-30, default: 12)

**Response:**
```json
{
  "success": true,
  "data": {
    "title": "Summer Sale",
    "count": 12,
    "photos": [...]
  },
  "message": "Found 12 suggested images for \"Summer Sale\""
}
```

---

## 🎨 **Image URLs**

Each photo includes multiple sizes:

```javascript
photo.urls.thumb    // 200px  - Thumbnails
photo.urls.small    // 400px  - Previews
photo.urls.regular  // 1080px - Display
photo.urls.full     // Original - Download
```

---

## ⚠️ **Important: Unsplash Requirements**

### **1. Track Downloads**
When user selects an image:
```javascript
await fetch('/api/unsplash/track-download', {
  method: 'POST',
  body: JSON.stringify({
    download_location: photo.links.download_location
  })
});
```

### **2. Show Attribution**
Always credit the photographer:
```html
Photo by <a href="https://unsplash.com/@{username}">
  {photographer_name}
</a> on Unsplash
```

---

## 💡 **Pro Tips**

1. **Debounce searches** - Wait 500ms after user stops typing
2. **Cache results** - Store recent searches in localStorage
3. **Show loading state** - Display spinner while fetching
4. **Allow manual search** - Let users search manually too
5. **Provide upload option** - Alternative to Unsplash

---

## 🐛 **Troubleshooting**

**Error: "Unsplash API key not configured"**
- Add `UNSPLASH_ACCESS_KEY` to `.env` file

**No images returned**
- Check if API key is valid
- Try simpler keywords
- Check Unsplash API status

**Rate limit exceeded**
- Demo tier: 50 requests/hour
- Production tier: 5000 requests/hour
- Implement caching to reduce calls

---

## ✅ **Status**

- ✅ Auto-suggest feature implemented
- ✅ Smart keyword extraction working
- ✅ API endpoint ready at `/api/unsplash/suggest`
- ✅ TypeScript build successful
- ✅ Ready for frontend integration

---

**Need more details?** See [UNSPLASH_INTEGRATION_GUIDE.md](./UNSPLASH_INTEGRATION_GUIDE.md) for complete documentation.
