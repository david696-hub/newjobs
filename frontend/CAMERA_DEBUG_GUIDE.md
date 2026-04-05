# Camera Access Debugging Guide

## Quick Test Steps

### 1. Open Browser Console
- Press F12 or right-click → Inspect → Console
- Look for camera-related messages

### 2. Test Camera Access Directly
Open browser console and run:
```javascript
// Test camera only
navigator.mediaDevices.getUserMedia({ video: true })
  .then(stream => {
    console.log('Camera works!');
    stream.getTracks().forEach(track => track.stop());
  })
  .catch(error => console.error('Camera failed:', error));

// Test microphone only
navigator.mediaDevices.getUserMedia({ audio: true })
  .then(stream => {
    console.log('Microphone works!');
    stream.getTracks().forEach(track => track.stop());
  })
  .catch(error => console.error('Microphone failed:', error));

// Test both
navigator.mediaDevices.getUserMedia({ video: true, audio: true })
  .then(stream => {
    console.log('Both camera and microphone work!');
    stream.getTracks().forEach(track => track.stop());
  })
  .catch(error => console.error('Media access failed:', error));
```

### 3. Check Browser Permissions
Go to browser settings and ensure:
- Camera permission is granted for your site
- Microphone permission is granted for your site
- No other apps are using the camera

### 4. Common Error Messages and Solutions

#### "NotAllowedError: Permission denied"
**Solution:**
1. Click the camera icon in the address bar
2. Select "Allow" for camera and microphone
3. Refresh the page

#### "NotFoundError: No media device found"
**Solution:**
1. Check if camera is connected and working
2. Try another camera/microphone
3. Restart browser

#### "NotReadableError: Device in use"
**Solution:**
1. Close other apps using camera (Zoom, Skype, etc.)
2. Refresh the page
3. Restart browser

#### "SecurityError: Secure context required"
**Solution:**
1. Use localhost (http://localhost:3000)
2. Or enable insecure flags in browser

### 5. Browser-Specific Solutions

#### Chrome
1. Go to `chrome://flags/#unsafely-treat-insecure-origin-as-secure`
2. Enable the flag
3. Add your HTTP URL
4. Restart Chrome

#### Firefox
1. Go to `about:config`
2. Search for `media.devices.insecure.enabled`
3. Set to `true`
4. Restart Firefox

#### Safari
1. Enable Develop menu in Preferences
2. Develop → Allow Media from Insecure Sources
3. Restart Safari

### 6. VideoRoom Component Debugging

The VideoRoom component now includes:
- `testCameraAccess()` function for basic testing
- Enhanced console logging
- Simplified error messages

**Console logs to look for:**
- "Testing camera access..."
- "Camera access successful!"
- "Requesting full media access..."
- "Media access granted!"

### 7. Test with Different URLs

Try these URLs in order:
1. `http://localhost:3000` (should work without flags)
2. `http://127.0.0.1:3000` (should work without flags)
3. `http://192.168.x.x:3000` (may need browser flags)

### 8. Final Checklist

- [ ] Browser supports getUserMedia
- [ ] Camera hardware is working
- [ ] Microphone hardware is working
- [ ] Browser permissions are granted
- [ ] No other apps are using camera
- [ ] Using localhost or browser flags configured
- [ ] Console shows success messages

### 9. If Still Not Working

1. Try a different browser
2. Restart your computer
3. Check for browser updates
4. Test with a simple HTML file:
```html
<!DOCTYPE html>
<html>
<body>
  <video id="video" width="640" height="480" autoplay></video>
  <script>
    navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      .then(stream => document.getElementById('video').srcObject = stream)
      .catch(error => console.error('Error:', error));
  </script>
</body>
</html>
```

Save this as `test.html` and open it in your browser to test basic camera functionality.
