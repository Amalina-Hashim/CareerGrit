import { useRef, useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Camera, Video, VideoOff, Mic, MicOff } from "lucide-react";

interface VideoRecorderProps {
  isRecording: boolean;
  onRecordingStateChange: (isRecording: boolean) => void;
  onVideoSaved?: (blob: Blob) => void;
}

export function VideoRecorder({
  isRecording,
  onRecordingStateChange,
  onVideoSaved
}: VideoRecorderProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [isMicOn, setIsMicOn] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Track retry attempts for the camera initialization
  const cameraInitAttempts = useRef(0);
  const maxCameraInitAttempts = 3;

  // DON'T initialize camera on component mount - wait for recording to start
  // This is deliberately left empty to prevent automatic camera activation
  useEffect(() => {
    console.log("VideoRecorder mounted - camera will NOT be initialized automatically");
    
    // Only set up cleanup function
    return () => {
      if (streamRef.current) {
        // Properly stop all tracks
        streamRef.current.getTracks().forEach(track => {
          track.stop();
          console.log(`Stopped camera track: ${track.kind}`);
        });
        streamRef.current = null;
      }
      
      // Also clear video element
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };
  }, []);

  // Toggle microphone
  const toggleMicrophone = () => {
    if (streamRef.current) {
      const audioTracks = streamRef.current.getAudioTracks();
      audioTracks.forEach(track => {
        track.enabled = !isMicOn;
      });
      
      setIsMicOn(!isMicOn);
    }
  };

  // Toggle camera with enhanced retry mechanism
  const toggleCamera = async (attempt: number = 0) => {
    if (isCameraOn) {
      // Turn off camera
      console.log("Turning camera off...");
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => {
          track.stop();
          console.log(`Stopped camera track: ${track.kind}`);
        });
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      setIsCameraOn(false);
    } else {
      // Turn on camera with retry
      try {
        console.log(`Turning camera on (attempt ${attempt + 1} of ${maxCameraInitAttempts})...`);
        setError(null);
        
        const stream = await navigator.mediaDevices.getUserMedia({ 
          video: {
            width: { ideal: 1080 },
            height: { ideal: 1920 },
            facingMode: "user"
          }, 
          audio: isMicOn 
        });
        
        if (videoRef.current) {
          // Ensure previous srcObject is cleaned up first
          if (videoRef.current.srcObject) {
            const oldStream = videoRef.current.srcObject as MediaStream;
            oldStream.getTracks().forEach(track => track.stop());
          }
          
          videoRef.current.srcObject = stream;
          
          // Make sure video is displayed immediately with retry
          videoRef.current.onloadedmetadata = () => {
            console.log("Camera video metadata loaded, playing video");
            
            const playVideo = () => {
              if (!videoRef.current) return;
              
              videoRef.current.play()
                .then(() => {
                  console.log("Camera video playing successfully after toggle");
                })
                .catch(e => {
                  console.error("Error playing camera video after toggle:", e);
                  
                  // Retry play if we haven't hit max retries
                  if (videoRef.current && attempt < 2) {
                    console.log("Retrying video play after toggle...");
                    setTimeout(playVideo, 500);
                  }
                });
            };
            
            // Start the play attempt
            playVideo();
          };
        }
        
        streamRef.current = stream;
        setIsCameraOn(true);
        console.log("Camera toggled on successfully");
      } catch (err) {
        console.error("Error accessing camera during toggle:", err);
        
        // Attempt auto-retry if not at max attempts
        if (attempt < maxCameraInitAttempts - 1) {
          const backoffDelay = Math.pow(2, attempt) * 300; // 300ms, 600ms, 1200ms
          console.log(`Retrying camera toggle in ${backoffDelay}ms...`);
          
          setTimeout(() => {
            toggleCamera(attempt + 1);
          }, backoffDelay);
        } else {
          // Max attempts reached, show error to user
          setError("Could not access camera. Please check permissions and try again.");
        }
      }
    }
  };

  // This useEffect ensures videoRef is ready before recording starts
  const [videoElementReady, setVideoElementReady] = useState(false);
  
  useEffect(() => {
    // Check if the video element exists
    if (videoRef.current) {
      console.log("Video element is available and ready");
      setVideoElementReady(true);
    } else {
      console.log("Video element not available yet");
      setVideoElementReady(false);
    }
  }, []);
  
  // Handle recording state
  useEffect(() => {
    // Skip if component is not fully mounted yet
    if (!videoElementReady && isRecording) {
      console.error("Cannot start recording - video element not ready yet");
      setError("Camera initialization failed. Please refresh the page and try again.");
      onRecordingStateChange(false);
      return;
    }
    
    const handleRecordingStateChange = async () => {
      if (isRecording) {
        console.log("Recording state changed to true, initializing camera immediately");
        
        // Always get a fresh camera stream when recording starts
        try {
          console.log("Getting fresh camera stream for recording");
          
          // First clean up any existing streams to ensure we start fresh
          if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => {
              track.stop();
              console.log(`Stopped existing camera track: ${track.kind}`);
            });
            streamRef.current = null;
          }
          
          // Clear video element
          if (videoRef.current) {
            videoRef.current.srcObject = null;
          }
          
          // Now get a fresh stream
          const stream = await navigator.mediaDevices.getUserMedia({ 
            video: {
              width: { ideal: 1080 },
              height: { ideal: 1920 },
              facingMode: "user"
            }, 
            audio: isMicOn 
          });
          
          console.log("Successfully obtained camera stream");
          
          // Double check that video element still exists
          if (videoRef.current) {
            console.log("Assigning stream to video element");
            // Update state first so the video element becomes visible in UI
            setIsCameraOn(true);
            
            // Assign stream to video element
            videoRef.current.srcObject = stream;
            streamRef.current = stream;
            
            // Make sure video element is visible in the DOM
            console.log("Video element is ready with dimensions:", 
              videoRef.current.offsetWidth, "x", videoRef.current.offsetHeight);
            
            // Force a delay before playing to ensure DOM updates
            setTimeout(() => {
              if (videoRef.current) {
                console.log("Attempting to play video after delay");
                videoRef.current.play()
                  .then(() => {
                    console.log("Camera video now playing in UI");
                    
                    // Start recording once video is playing
                    console.log("Starting recording now that camera is ready");
                    startRecording();
                  })
                  .catch(e => {
                    console.error("Failed to play video:", e);
                    setError("Could not display camera feed. Please check browser settings.");
                    onRecordingStateChange(false);
                  });
              }
            }, 300);
          } else {
            console.error("Video element not available after getting stream");
            setError("Camera view not ready. Please refresh and try again.");
            onRecordingStateChange(false);
          }
        } catch (err) {
          console.error("Error accessing camera for recording:", err);
          setError("Failed to access camera. Please check permissions and try again.");
          onRecordingStateChange(false);
        }
      } else {
        // Stop recording when isRecording becomes false
        stopRecording();
      }
    };
    
    if (videoElementReady || !isRecording) {
      handleRecordingStateChange();
    }
    
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRecording, videoElementReady]);

  // Start recording with enhanced error handling
  const startRecording = () => {
    // Clear any previous error
    setError(null);
    
    // Check if camera is available
    if (!streamRef.current) {
      console.error("Attempted to start recording without camera access");
      setError("Camera is not available for recording. Please enable your camera.");
      onRecordingStateChange(false);
      return;
    }

    // Check if we have video tracks
    const videoTracks = streamRef.current.getVideoTracks();
    if (videoTracks.length === 0) {
      console.error("No video tracks available in the stream");
      setError("No video track found. Please check your camera settings.");
      onRecordingStateChange(false);
      return;
    }

    // Reset chunks array
    chunksRef.current = [];
    
    try {
      console.log("Starting to record video...");
      const options = { mimeType: 'video/webm;codecs=vp9,opus' };
      
      // Try to create a MediaRecorder with the preferred codec, fall back to default if not supported
      let mediaRecorder: MediaRecorder;
      try {
        mediaRecorder = new MediaRecorder(streamRef.current, options);
        console.log("Using VP9 codec for recording");
      } catch (codecError) {
        console.warn("VP9 codec not supported, falling back to default codec", codecError);
        mediaRecorder = new MediaRecorder(streamRef.current);
      }
      
      // Set up data available handler
      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
          console.log(`Received data chunk: ${event.data.size} bytes`);
        }
      };
      
      // Set up error handler
      mediaRecorder.onerror = (event) => {
        console.error("MediaRecorder error:", event);
        setError("Recording error occurred. Please try again.");
        onRecordingStateChange(false);
      };
      
      // Set up stop handler
      mediaRecorder.onstop = () => {
        console.log("MediaRecorder stopped, creating video blob");
        // Check if we have any chunks before creating blob
        if (chunksRef.current.length === 0) {
          console.error("No data chunks collected during recording");
          setError("No video data captured. Please try again.");
          return;
        }
        
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        console.log(`Created video blob: ${blob.size} bytes`);
        
        if (blob.size < 1000) {
          console.warn("Video blob is suspiciously small, may indicate recording issues");
        }
        
        if (onVideoSaved) {
          onVideoSaved(blob);
        }
      };
      
      // Start recording with a timeslice to ensure we get regular ondataavailable events
      mediaRecorder.start(1000); // Get chunks every second
      mediaRecorderRef.current = mediaRecorder;
      console.log("Recording started successfully");
    } catch (err) {
      console.error("Error starting recording:", err);
      setError("Failed to start recording. Please check your browser permissions and try again.");
      onRecordingStateChange(false);
    }
  };

  // Stop recording with enhanced error handling
  const stopRecording = () => {
    if (!mediaRecorderRef.current) {
      console.log("No active media recorder to stop");
      return;
    }
    
    try {
      console.log("Stopping recording, current state:", mediaRecorderRef.current.state);
      
      if (mediaRecorderRef.current.state !== 'inactive') {
        // Ensure we have some data by requesting a final chunk
        if (mediaRecorderRef.current.state === 'recording') {
          try {
            mediaRecorderRef.current.requestData();
          } catch (dataError) {
            console.warn("Error requesting final data chunk:", dataError);
          }
          
          // Stop the recorder
          mediaRecorderRef.current.stop();
          console.log("Recording stopped successfully");
        } else {
          console.warn("MediaRecorder not in recording state, can't stop");
        }
      } else {
        console.log("MediaRecorder already inactive");
      }
    } catch (err) {
      console.error("Error stopping recording:", err);
      setError("Error stopping recording. Your video may not be saved correctly.");
    } finally {
      // Always clear the reference
      mediaRecorderRef.current = null;
    }
  };

  // Recording indicator
  const RecordingIndicator = () => (
    <div className="absolute top-3 right-3 flex items-center gap-2 bg-black bg-opacity-60 px-2 py-1 rounded-full">
      <div className="h-2 w-2 bg-red-500 rounded-full animate-pulse"></div>
      <span className="text-white text-xs font-medium">Recording</span>
    </div>
  );

  // useEffect to ensure videoRef is properly initialized
  useEffect(() => {
    console.log("Video element ref was updated:", videoRef.current ? "exists" : "null");
    
    // Check if we're missing the videoRef but isCameraOn is true
    if (!videoRef.current && isCameraOn) {
      console.warn("Camera is marked as on but video element is missing");
      setIsCameraOn(false);
    }
    
    // Set videoElementReady based on the existence of videoRef.current
    setVideoElementReady(!!videoRef.current);
    
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCameraOn]);
  
  // Force camera on when recording starts
  useEffect(() => {
    console.log("Recording state changed:", isRecording);
    
    // If recording is starting, force camera initialization
    if (isRecording && !isCameraOn) {
      console.log("Recording started but camera is off, turning camera on immediately");
      // Use a wrapped function to avoid the direct dependency on toggleCamera
      const activateCamera = async () => {
        try {
          // Now get a fresh stream
          const stream = await navigator.mediaDevices.getUserMedia({ 
            video: {
              width: { ideal: 1080 },
              height: { ideal: 1920 },
              facingMode: "user"
            }, 
            audio: isMicOn 
          });
          
          console.log("Successfully obtained camera stream directly");
          
          if (videoRef.current) {
            // Update state first so the video element becomes visible in UI
            setIsCameraOn(true);
            
            // Assign stream to video element
            videoRef.current.srcObject = stream;
            streamRef.current = stream;
            videoRef.current.play().catch(e => console.error("Error playing video:", e));
          }
        } catch (err) {
          console.error("Error in direct camera activation:", err);
          setError("Camera access failed. Please check permissions and try again.");
        }
      };
      
      activateCamera();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRecording, isCameraOn]);
  
  return (
    <div className="h-full">
      <div className="relative rounded-lg overflow-hidden bg-black flex items-center justify-center h-full w-full min-h-[240px]">
        {/* Always render the video element regardless of camera state */}
        <video 
          ref={videoRef} 
          autoPlay 
          playsInline 
          muted 
          className="h-full w-full object-cover"
          id="user-camera-video"
          style={{ display: isCameraOn ? 'block' : 'none' }}
        />
        
        {!isCameraOn && (
          <div className="text-gray-400 flex flex-col items-center">
            <VideoOff size={48} />
            <p className="mt-2 text-sm">Camera is off</p>
            {isRecording && <p className="mt-2 text-xs text-red-400">Camera should be on during recording</p>}
          </div>
        )}
        
        {isRecording && <RecordingIndicator />}
        
        {error && (
          <div className="absolute bottom-0 left-0 right-0 bg-red-500 text-white text-sm p-2">
            {error}
          </div>
        )}
      </div>
      
      <div className="flex justify-center gap-3 mt-2">
        <Button 
          variant="outline" 
          size="sm" 
          className="rounded-full w-10 h-10 p-0 flex items-center justify-center"
          onClick={() => toggleCamera(0)}
        >
          {isCameraOn ? <Video size={18} /> : <VideoOff size={18} />}
        </Button>
        
        <Button 
          variant="outline"
          size="sm" 
          className="rounded-full w-10 h-10 p-0 flex items-center justify-center"
          onClick={toggleMicrophone}
        >
          {isMicOn ? <Mic size={18} /> : <MicOff size={18} />}
        </Button>
      </div>
    </div>
  );
}