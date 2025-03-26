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

  // Initialize camera when component mounts with auto-retry capability
  useEffect(() => {
    const initCamera = async (attempt = 0) => {
      try {
        console.log(`Initializing camera (attempt ${attempt + 1} of ${maxCameraInitAttempts})...`);
        
        // Clear any previous errors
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
          
          // Make sure video is displayed properly with timeout-based retry
          videoRef.current.onloadedmetadata = () => {
            console.log("Video metadata loaded, playing video");
            
            const playVideo = () => {
              if (!videoRef.current) return;
              
              videoRef.current.play()
                .then(() => {
                  console.log("Camera video playing successfully");
                  // Reset attempts counter on success
                  cameraInitAttempts.current = 0;
                })
                .catch(e => {
                  console.error("Error playing camera video:", e);
                  
                  // Only retry if there's still a video element and we haven't hit max retries
                  if (videoRef.current && attempt < 2) {
                    console.log("Retrying video play...");
                    // Short delay before retry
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
        console.log("Camera initialized successfully");
        
        // Reset the attempt counter on success
        cameraInitAttempts.current = 0;
      } catch (err) {
        console.error("Error accessing camera:", err);
        
        // Attempt auto-retry with exponential backoff if not at max attempts
        if (attempt < maxCameraInitAttempts - 1) {
          const backoffDelay = Math.pow(2, attempt) * 300; // 300ms, 600ms, 1200ms
          console.log(`Retrying camera initialization in ${backoffDelay}ms...`);
          
          setTimeout(() => {
            initCamera(attempt + 1);
          }, backoffDelay);
        } else {
          // Max attempts reached, show error to user
          setError("Could not access camera. Please check permissions and try again.");
          setIsCameraOn(false);
        }
      }
    };

    // Initialize camera immediately with attempt counter at 0
    initCamera(0);

    // Cleanup function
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
  }, [isMicOn]);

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

  // Handle recording state
  useEffect(() => {
    const handleRecordingStateChange = async () => {
      if (isRecording) {
        console.log("Recording state changed to true, ensuring camera is on before recording");
        
        // Always try to initialize the camera when recording starts
        try {
          // If camera is already on, initialize the recording
          if (isCameraOn && streamRef.current) {
            console.log("Camera is already on, starting recording directly");
            startRecording();
          } else {
            // Force turn on camera with new stream
            console.log("Forcing camera to turn on for recording");
            
            try {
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
                
                // Play video immediately
                videoRef.current.play()
                  .then(() => {
                    console.log("Camera video playing successfully for recording");
                    streamRef.current = stream;
                    setIsCameraOn(true);
                    
                    // Start recording with a short delay to ensure video is visible
                    setTimeout(() => {
                      startRecording();
                    }, 100);
                  })
                  .catch(e => {
                    console.error("Error playing camera for recording:", e);
                    setError("Could not play camera feed. Please check browser settings.");
                    onRecordingStateChange(false);
                  });
              }
            } catch (err) {
              console.error("Error accessing camera for recording:", err);
              setError("Failed to access camera. Please check permissions and try again.");
              onRecordingStateChange(false);
            }
          }
        } catch (err) {
          console.error("Error in recording initialization:", err);
          setError("Failed to initialize recording. Please try again.");
          onRecordingStateChange(false);
        }
      } else {
        // Stop recording when isRecording becomes false
        stopRecording();
      }
    };
    
    handleRecordingStateChange();
    
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRecording]);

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

  return (
    <div className="h-full">
      <div className="relative rounded-lg overflow-hidden bg-black flex items-center justify-center h-full w-full">
        {isCameraOn ? (
          <video 
            ref={videoRef} 
            autoPlay 
            playsInline 
            muted 
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="text-gray-400 flex flex-col items-center">
            <VideoOff size={48} />
            <p className="mt-2 text-sm">Camera is off</p>
          </div>
        )}
        
        {isRecording && <RecordingIndicator />}
        
        {error && (
          <div className="absolute bottom-0 left-0 right-0 bg-red-500 text-white text-sm p-2">
            {error}
          </div>
        )}
      </div>
      
      <div className="flex justify-center gap-3">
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