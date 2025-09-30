# 🖼️ Unsplash Integration Guide

## 📋 **Overview**

The Unsplash integration provides automatic image suggestions for campaigns based on the campaign title. When users enter a campaign title, the system automatically extracts keywords and suggests relevant high-quality images from Unsplash.

---

## 🔑 **Setup & Configuration**

### **1. Get Unsplash API Key**

1. Go to [Unsplash Developers](https://unsplash.com/developers)
2. Create a new application
3. Copy your **Access Key**

### **2. Add to Environment Variables**

Add the following to your `.env` file:

```bash
# Unsplash API Configuration
UNSPLASH_ACCESS_KEY=your_unsplash_access_key_here
```

**Example:**
```bash
UNSPLASH_ACCESS_KEY=xYz123aBc456dEf789gHi012jKl345mNo678pQr901sTu234vWx567
```

---

## 🚀 **API Endpoints**

### **1. Auto-Suggest Images (NEW!)**
Automatically get relevant images based on campaign title.

**Endpoint:** `GET /api/unsplash/suggest`

**Parameters:**
- `title` (required): Campaign title
- `count` (optional): Number of images (1-30, default: 12)

**Example Request:**
```bash
GET /api/unsplash/suggest?title=Summer Sale Coffee Discount&count=12
```

**Example Response:**
```json
{
  "success": true,
  "data": {
    "title": "Summer Sale Coffee Discount",
    "count": 12,
    "photos": [
      {
        "id": "abc123",
        "width": 4000,
        "height": 3000,
        "color": "#f3f3f3",
        "urls": {
          "raw": "https://images.unsplash.com/photo-...",
          "full": "https://images.unsplash.com/photo-...",
          "regular": "https://images.unsplash.com/photo-...",
          "small": "https://images.unsplash.com/photo-...",
          "thumb": "https://images.unsplash.com/photo-..."
        },
        "user": {
          "name": "John Doe",
          "username": "johndoe",
          "profile_image": {
            "small": "https://images.unsplash.com/profile-...",
            "medium": "https://images.unsplash.com/profile-...",
            "large": "https://images.unsplash.com/profile-..."
          }
        },
        "links": {
          "download_location": "https://api.unsplash.com/photos/.../download"
        }
      }
      // ... more photos
    ]
  },
  "message": "Found 12 suggested images for \"Summer Sale Coffee Discount\""
}
```

### **2. Search Photos**
Manual search for specific keywords.

**Endpoint:** `GET /api/unsplash/search`

**Parameters:**
- `query` (required): Search query
- `page` (optional): Page number (default: 1)
- `per_page` (optional): Results per page (1-30, default: 20)

**Example:**
```bash
GET /api/unsplash/search?query=coffee&page=1&per_page=20
```

### **3. Get Random Photos**
Get random photos, optionally filtered by query.

**Endpoint:** `GET /api/unsplash/random`

**Parameters:**
- `count` (optional): Number of photos (1-30, default: 10)
- `query` (optional): Filter by keyword

**Example:**
```bash
GET /api/unsplash/random?count=10&query=food
```

### **4. Get Photo by ID**
Get details of a specific photo.

**Endpoint:** `GET /api/unsplash/photo/:id`

**Example:**
```bash
GET /api/unsplash/photo/abc123
```

### **5. Track Download**
Track photo download (Unsplash API requirement).

**Endpoint:** `POST /api/unsplash/track-download`

**Parameters:**
- `download_location` (required): Download URL from photo object

**Example:**
```bash
POST /api/unsplash/track-download?download_location=https://api.unsplash.com/photos/.../download
```

### **6. Get API Status**
Check if Unsplash API is configured and working.

**Endpoint:** `GET /api/unsplash/status`

**Example Response:**
```json
{
  "success": true,
  "data": {
    "configured": true,
    "working": true
  }
}
```

---

## 🧠 **How Auto-Suggest Works**

### **Keyword Extraction Algorithm**

1. **Clean Title**: Remove special characters and convert to lowercase
2. **Remove Stop Words**: Filter out common words (a, an, the, and, or, etc.)
3. **Prioritize Keywords**: Identify campaign-relevant words:
   - Priority: sale, discount, offer, deal, special, new, free, etc.
   - Category-specific: food, drink, coffee, restaurant, fashion, beauty, etc.
4. **Search Multiple Keywords**: Search for images using extracted keywords
5. **Aggregate Results**: Combine and deduplicate results
6. **Return Best Matches**: Return up to requested count

### **Example Extraction**

**Input Title:** "Summer Sale - Get 20% Off Coffee"

**Extracted Keywords:**
1. `sale` (priority keyword)
2. `coffee` (priority keyword)
3. `summer` (priority keyword)
4. `discount` (implied from context)

**Search Strategy:**
- Search for "sale" → Get 3-4 images
- Search for "coffee" → Get 3-4 images
- Search for "summer" → Get 3-4 images
- Combine and deduplicate → Return 12 unique images

---

## 💡 **Frontend Integration**

### **React/JavaScript Example**

```javascript
// Auto-suggest images when user types campaign title
const getSuggestedImages = async (campaignTitle) => {
  try {
    const response = await fetch(
      `/api/unsplash/suggest?title=${encodeURIComponent(campaignTitle)}&count=12`,
      {
        headers: {
          'Authorization': `Bearer ${accessToken}`
        }
      }
    );
    
    const result = await response.json();
    
    if (result.success) {
      return result.data.photos;
    }
  } catch (error) {
    console.error('Error getting suggested images:', error);
    return [];
  }
};

// Usage in component
const CampaignForm = () => {
  const [title, setTitle] = useState('');
  const [suggestedImages, setSuggestedImages] = useState([]);
  const [loading, setLoading] = useState(false);

  const handleTitleChange = async (e) => {
    const newTitle = e.target.value;
    setTitle(newTitle);
    
    // Debounce: Only search when user stops typing
    if (newTitle.length > 3) {
      setLoading(true);
      const images = await getSuggestedImages(newTitle);
      setSuggestedImages(images);
      setLoading(false);
    }
  };

  return (
    <div>
      <input 
        type="text" 
        value={title}
        onChange={handleTitleChange}
        placeholder="Enter campaign title..."
      />
      
      {loading && <p>Loading suggestions...</p>}
      
      <div className="image-grid">
        {suggestedImages.map(photo => (
          <img 
            key={photo.id}
            src={photo.urls.small}
            alt={photo.user.name}
            onClick={() => selectImage(photo)}
          />
        ))}
      </div>
    </div>
  );
};
```

### **With Debouncing**

```javascript
import { useState, useEffect } from 'react';
import { debounce } from 'lodash';

const useImageSuggestions = (title) => {
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchSuggestions = debounce(async (searchTitle) => {
    if (searchTitle.length < 3) {
      setImages([]);
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(
        `/api/unsplash/suggest?title=${encodeURIComponent(searchTitle)}`
      );
      const result = await response.json();
      setImages(result.data.photos);
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  }, 500); // Wait 500ms after user stops typing

  useEffect(() => {
    fetchSuggestions(title);
  }, [title]);

  return { images, loading };
};
```

---

## 📊 **Unsplash API Compliance**

### **Required: Download Tracking**

Whenever a user selects and uses an image, you **MUST** track the download:

```javascript
const selectImage = async (photo) => {
  // Track download (Unsplash requirement)
  await fetch('/api/unsplash/track-download', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${accessToken}`
    },
    body: JSON.stringify({
      download_location: photo.links.download_location
    })
  });
  
  // Use the image
  setSelectedImage(photo.urls.regular);
};
```

### **Required: Attribution**

Always display photographer credit:

```html
<div class="image-attribution">
  Photo by 
  <a href={`https://unsplash.com/@${photo.user.username}?utm_source=biz365&utm_medium=referral`}>
    {photo.user.name}
  </a>
  on 
  <a href="https://unsplash.com/?utm_source=biz365&utm_medium=referral">
    Unsplash
  </a>
</div>
```

---

## 🎯 **Best Practices**

### **1. Debounce User Input**
Don't make API calls on every keystroke. Wait 300-500ms after user stops typing.

### **2. Cache Results**
Store results in state/memory to avoid duplicate API calls.

### **3. Show Loading States**
Display a loading indicator while fetching images.

### **4. Handle Errors Gracefully**
Provide fallback options if Unsplash is unavailable.

### **5. Image Selection**
Allow users to:
- Select from suggestions
- Search manually
- Upload their own images

### **6. Optimize Images**
Use appropriate URL sizes:
- `thumb`: 200px (thumbnails)
- `small`: 400px (previews)
- `regular`: 1080px (display)
- `full`: Original size (download)

---

## 🔧 **Testing**

### **Check API Status**
```bash
curl -X GET "http://localhost:5000/api/unsplash/status" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### **Test Auto-Suggest**
```bash
curl -X GET "http://localhost:5000/api/unsplash/suggest?title=Coffee%20Sale&count=12" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### **Expected Response**
- Status: 200 OK
- Response contains array of photo objects
- Each photo has `id`, `urls`, `user`, `links`

---

## 🐛 **Troubleshooting**

### **"Unsplash API key not configured"**
**Solution:** Add `UNSPLASH_ACCESS_KEY` to your `.env` file

### **"Failed to search photos"**
**Possible causes:**
- Invalid API key
- Rate limit exceeded (50 requests/hour for demo, 5000 for production)
- Network connectivity issues

### **No images returned**
**Possible causes:**
- Search query too specific
- No matching images available
- Try broader keywords

### **API Rate Limits**
- **Demo**: 50 requests/hour
- **Production**: 5000 requests/hour
- Implement caching to reduce API calls

---

## 📝 **Rate Limiting**

Unsplash has different rate limits based on your API tier:

| Tier | Requests/Hour | Best For |
|------|---------------|----------|
| Demo | 50 | Development & Testing |
| Production | 5,000 | Live Applications |

**Recommendations:**
1. Cache popular searches
2. Implement request throttling
3. Use local storage for recently searched terms
4. Consider upgrading to Production tier for live apps

---

## 🎉 **Features**

✅ **Automatic keyword extraction** from campaign titles  
✅ **Smart prioritization** of campaign-relevant keywords  
✅ **Duplicate removal** for clean results  
✅ **Multiple search strategies** for better coverage  
✅ **Fallback to full title** if keywords don't match  
✅ **Configurable result count** (1-30 images)  
✅ **Landscape orientation** optimized for campaigns  
✅ **Download tracking** for API compliance  
✅ **Photo attribution** support  

---

## 🚀 **Summary**

The Unsplash integration is now fully functional with:

1. ✅ **Auto-suggest endpoint** at `/api/unsplash/suggest`
2. ✅ **Smart keyword extraction** algorithm
3. ✅ **All required Unsplash API compliance** features
4. ✅ **Production-ready** error handling
5. ✅ **Easy frontend integration** examples

Just add your `UNSPLASH_ACCESS_KEY` to the environment variables and you're ready to go!

---

*For more information, visit [Unsplash API Documentation](https://unsplash.com/documentation)*
