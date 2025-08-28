import React, { useState, useEffect, useCallback } from 'react';
import './App.css';
import { initializeApp } from 'firebase/app';
import { getDatabase, ref, set, get } from 'firebase/database';

const firebaseConfig = {
  apiKey: process.env.REACT_APP_FIREBASE_API_KEY,
  authDomain: process.env.REACT_APP_FIREBASE_AUTH_DOMAIN,
  databaseURL: process.env.REACT_APP_FIREBASE_DATABASE_URL,
  projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID,
  storageBucket: process.env.REACT_APP_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.REACT_APP_FIREBASE_APP_ID,
  measurementId: process.env.REACT_APP_FIREBASE_MEASUREMENT_ID
};

const app = initializeApp(firebaseConfig);
const database = getDatabase(app);

function App() {
  const [selectedImage, setSelectedImage] = useState(null);
  const [selectedImagePreview, setSelectedImagePreview] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [selectedImageSlot, setSelectedImageSlot] = useState(1);
  const [nowPlaying, setNowPlaying] = useState('');

  const playNote = useCallback((keyCode) => {
    // Audio file mapping for each key
    const audioFileMap = {
      65: '040',  // A -> C
      87: '041',  // W -> C#
      83: '042',  // S -> D
      69: '043',  // E -> D#
      68: '044',  // D -> E
      70: '045',  // F -> F
      84: '046',  // T -> F#
      71: '047',  // G -> G
      89: '048',  // Y -> G#
      72: '049',  // H -> A
      85: '050',  // U -> A#
      74: '051',  // J -> B
      75: '052',  // K -> C2
      79: '053',  // O -> C#2
      76: '054',  // L -> D2
      80: '055',  // P -> D#2
      186: '056'  // ; -> E2
    };

    const keyElement = document.querySelector(`[data-key="${keyCode}"]`);
    if (!keyElement) return;

    const keyNote = keyElement.getAttribute("data-note");
    setNowPlaying(keyNote);
    keyElement.classList.add("playing");
    
    const audioFile = audioFileMap[keyCode];
    if (audioFile) {
      const audio = new Audio(`https://carolinegabriel.com/demo/js-keyboard/sounds/${audioFile}.wav`);
      audio.currentTime = 0;
      audio.play().catch(e => console.log('Audio play failed:', e));
    }
    
    setTimeout(() => {
      keyElement.classList.remove("playing");
    }, 100);
  }, []);

  useEffect(() => {
    const handleKeyPress = (e) => {
      playNote(e.keyCode);
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [playNote]);

  const uploadImageToCloudinary = async () => {
    if (!selectedImage) {
      alert('Please select an image first');
      return;
    }

    const filename = selectedImage.name.replace(/\.[^/.]+$/, '');
    const publicId = `piano/${filename}`;

    const formData = new FormData();
    formData.append('file', selectedImage);
    formData.append('upload_preset', process.env.REACT_APP_CLOUDINARY_UPLOAD_PRESET);
    formData.append('cloud_name', process.env.REACT_APP_CLOUDINARY_CLOUD_NAME);
    formData.append('public_id', publicId);
    formData.append('filename_override', selectedImage.name);

    try {
      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${process.env.REACT_APP_CLOUDINARY_CLOUD_NAME}/image/upload`,
        {
          method: 'POST',
          body: formData,
        }
      );

      const data = await response.json();
      
      if (response.ok) {
        const cloudinaryUrl = data.secure_url;
        setImageUrl(cloudinaryUrl);
        
        await set(ref(database, `pianoManager/lastImage${selectedImageSlot}`), cloudinaryUrl);
        alert(`Image uploaded to Cloudinary and saved to slot ${selectedImageSlot}!`);
      } else {
        console.error('Upload failed:', data);
        alert('Upload failed: ' + (data.error?.message || 'Unknown error'));
      }
    } catch (error) {
      console.error('Error uploading image:', error);
      alert('Error uploading image: ' + error.message);
    }
  };

  const loadImageFromFirebase = async () => {
    try {
      const dbRef = ref(database, `pianoManager/lastImage${selectedImageSlot}`);
      const snapshot = await get(dbRef);
      
      if (snapshot.exists()) {
        const url = snapshot.val();
        setImageUrl(url);
        alert(`Image loaded from slot ${selectedImageSlot}!`);
      } else {
        alert(`No image found in slot ${selectedImageSlot}`);
      }
    } catch (error) {
      console.error('Error loading image URL:', error);
      alert('Failed to load image from Firebase');
    }
  };

  const handleImageSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedImage(file);
      const previewUrl = URL.createObjectURL(file);
      setSelectedImagePreview(previewUrl);
    }
  };

  return (
    <div className="App">
      <header className="App-header">
        <h1>JS Piano with Song Images</h1>
        <h2>Use your keyboard to play. Save and load images of your songs.</h2>
        
        {/* Image Display Area */}
        <div className="image-section">
          {imageUrl && (
            <div className="current-image">
              <img 
                src={imageUrl} 
                alt="Current song" 
                style={{ 
                  width: '100%', 
                  maxHeight: '500px', 
                  objectFit: 'contain', 
                  border: '2px solid #028ae9',
                  borderRadius: '8px',
                  marginBottom: '20px'
                }}
              />
            </div>
          )}
          
          {/* Image Upload Controls */}
          <div className="upload-controls">
            <input
              type="file"
              accept="image/*"
              onChange={handleImageSelect}
              style={{ marginBottom: '15px' }}
            />
            
            <div className="slot-selector" style={{ marginBottom: '15px' }}>
              <span style={{ marginRight: '10px', color: 'white' }}>Select slot: </span>
              {[1, 2, 3, 4, 5].map(slot => (
                <label key={slot} style={{ marginRight: '15px', color: 'white' }}>
                  <input
                    type="radio"
                    value={slot}
                    checked={selectedImageSlot === slot}
                    onChange={(e) => setSelectedImageSlot(parseInt(e.target.value))}
                    style={{ marginRight: '5px' }}
                  />
                  {slot}
                </label>
              ))}
            </div>
            
            <div className="cloudinary-buttons">
              <button onClick={uploadImageToCloudinary} className="save-button">
                📤 Save to Cloudinary (Slot {selectedImageSlot})
              </button>
              <button onClick={loadImageFromFirebase} className="load-button">
                📥 Load from Cloudinary (Slot {selectedImageSlot})
              </button>
            </div>
            
            {selectedImagePreview && (
              <div style={{ marginTop: '20px' }}>
                <p style={{ color: 'white' }}>Selected Image Preview:</p>
                <img 
                  src={selectedImagePreview} 
                  alt="Selected preview" 
                  style={{ 
                    width: '100%', 
                    maxHeight: '200px', 
                    objectFit: 'contain', 
                    border: '1px solid #ccc',
                    borderRadius: '4px'
                  }}
                />
              </div>
            )}
          </div>
        </div>

        {/* Piano Display */}
        <div className="piano-section">
          <div className="nowplaying">{nowPlaying}</div>
          
          <div className="keys">
            <div data-key="65" className="key" data-note="C">
              <span className="hints">A</span>
            </div>
            <div data-key="87" className="key sharp" data-note="C#">
              <span className="hints">W</span>
            </div>
            <div data-key="83" className="key" data-note="D">
              <span className="hints">S</span>
            </div>
            <div data-key="69" className="key sharp" data-note="D#">
              <span className="hints">E</span>
            </div>
            <div data-key="68" className="key" data-note="E">
              <span className="hints">D</span>
            </div>
            <div data-key="70" className="key" data-note="F">
              <span className="hints">F</span>
            </div>
            <div data-key="84" className="key sharp" data-note="F#">
              <span className="hints">T</span>
            </div>
            <div data-key="71" className="key" data-note="G">
              <span className="hints">G</span>
            </div>
            <div data-key="89" className="key sharp" data-note="G#">
              <span className="hints">Y</span>
            </div>
            <div data-key="72" className="key" data-note="A">
              <span className="hints">H</span>
            </div>
            <div data-key="85" className="key sharp" data-note="A#">
              <span className="hints">U</span>
            </div>
            <div data-key="74" className="key" data-note="B">
              <span className="hints">J</span>
            </div>
            <div data-key="75" className="key" data-note="C">
              <span className="hints">K</span>
            </div>
            <div data-key="79" className="key sharp" data-note="C#">
              <span className="hints">O</span>
            </div>
            <div data-key="76" className="key" data-note="D">
              <span className="hints">L</span>
            </div>
            <div data-key="80" className="key sharp" data-note="D#">
              <span className="hints">P</span>
            </div>
            <div data-key="186" className="key" data-note="E">
              <span className="hints">;</span>
            </div>
          </div>
        </div>
      </header>
    </div>
  );
}

export default App;