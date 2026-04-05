# Browser Compatibility Debugging

## Issue Analysis
The error `Cannot read properties of undefined (reading 'getUserMedia')` indicates that `navigator.mediaDevices` is undefined. This can happen in several scenarios:

## Common Causes

### 1. **Browser Compatibility**
- **IE**: No support for getUserMedia
- **Old Chrome/Firefox**: May need prefixed versions
- **Mobile browsers**: Limited support

### 2. **Security Context Issues**
- **HTTP on non-localhost**: Some browsers block mediaDevices
- **iframe context**: Parent page may restrict access
- **Mixed content**: HTTPS page loading HTTP script
- **Browser security policies**: Corporate or school restrictions

### 3. **Environment Issues**
- **Node.js environment**: navigator may be limited
- **Testing framework**: Jest, Cypress may mock navigator
- **Browser extensions**: Security extensions blocking access

## Quick Diagnostic Tests

### Test 1: Check Browser Support
Run in browser console:
```javascript
console.log('Browser:', navigator.userAgent);
console.log('Protocol:', window.location.protocol);
console.log('Hostname:', window.location.hostname);
console.log('In iframe:', window.self !== window.top);
console.log('Navigator object:', navigator);
console.log('MediaDevices:', navigator.mediaDevices);
console.log('Legacy getUserMedia:', navigator.getUserMedia);
console.log('WebKit getUserMedia:', navigator.webkitGetUserMedia);
console.log('Moz getUserMedia:', navigator.mozGetUserMedia);
```

### Test 2: Try Different Methods
```javascript
// Modern method
if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
  console.log('Modern getUserMedia available');
}

// Legacy methods
if (navigator.getUserMedia) console.log('Legacy getUserMedia available');
if (navigator.webkitGetUserMedia) console.log('WebKit getUserMedia available');
if (navigator.mozGetUserMedia) console.log('Mozilla getUserMedia available');
```

### Test 3: Force HTTPS Check
```javascript
// Check if browser is blocking due to HTTP
if (window.location.protocol === 'http:' && 
    window.location.hostname !== 'localhost' && 
    window.location.hostname !== '127.0.0.1') {
  console.warn('HTTP on non-localhost may be blocked by browser');
}
```

## Solutions

### Solution 1: Use Localhost
```bash
# Start development server on localhost
npm run dev -- --host localhost
# Or
npm run dev -- --host 127.0.0.1
```

### Solution 2: Browser Flags
**Chrome:**
1. Go to `chrome://flags/#unsafely-treat-insecure-origin-as-secure`
2. Add your HTTP URL
3. Restart Chrome

**Firefox:**
1. Go to `about:config`
2. Set `media.devices.insecure.enabled` to `true`
3. Restart Firefox

### Solution 3: Use HTTPS in Development
```bash
# Generate self-signed certificate
npm install -g mkcert
mkcert -install
mkcert localhost 127.0.0.1

# Use with Vite (if applicable)
npm run dev -- --https
```

### Solution 4: Check for iframe
If your app is running in an iframe:
```javascript
if (window.self !== window.top) {
  console.warn('Running in iframe - media access may be restricted');
}
```

## Updated VideoRoom Component

The component now includes:
- **Fallback methods** for older browsers
- **Detailed logging** to identify the issue
- **Legacy API support** (webkitGetUserMedia, mozGetUserMedia)
- **Better error messages** with specific guidance

## Testing Steps

1. **Open browser console**
2. **Navigate to VideoRoom**
3. **Check the new log messages:**
   - Browser info
   - Available getUserMedia methods
   - Specific error details

4. **Try the diagnostic tests** above in console

5. **Based on results, apply the appropriate solution**

## Expected Console Output

**Working:**
```
Navigator: [object Navigator]
MediaDevices available: true
getUserMedia available: true
Testing camera access...
Camera access successful!
```

**Not Working:**
```
Navigator: [object Navigator]
MediaDevices available: false
getUserMedia available: false
Camera test failed: getUserMedia is not available in this browser...
```

This should help identify exactly what's causing the issue in your specific environment.
