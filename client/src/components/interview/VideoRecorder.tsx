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

  // Initialize camera when component mounts
  useEffect(() => {
    const initCamera = async () => {
      try {
        console.log("Initializing camera...");
        const stream = await navigator.mediaDevices.getUserMedia({ 
          video: {
            width: { ideal: 1080 },
            height: { ideal: 1920 },
            facingMode: "user"
          }, 
          audio: isMicOn 
        });
        
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          
          // Make sure video is displayed properly
          videoRef.current.onloadedmetadata = () => {
            console.log("Video metadata loaded, playing video");
            videoRef.current?.play().catch(e => {
              console.error("Error playing camera video:", e);
            });
          };
        }
        
        streamRef.current = stream;
        setIsCameraOn(true);
        setError(null);
        console.log("Camera initialized successfully");
      } catch (err) {
        console.error("Error accessing camera:", err);
        setError("Could not access camera. Please check permissions.");
        setIsCameraOn(false);
      }
    };

    // Initialize camera immediately
    initCamera();

    // Cleanup function
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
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

  // Toggle camera
  const toggleCamera = async () => {
    if (isCameraOn) {
      // Turn off camera
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      setIsCameraOn(false);
    } else {
      // Turn on camera
      try {
        console.log("Turning camera on...");
        const stream = await navigator.mediaDevices.getUserMedia({ 
          video: {
            width: { ideal: 1080 },
            height: { ideal: 1920 },
            facingMode: "user"
          }, 
          audio: isMicOn 
        });
        
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          
          // Make sure video is displayed immediately
          videoRef.current.onloadedmetadata = () => {
            console.log("Camera video metadata loaded, playing video");
            videoRef.current?.play().catch(e => {
              console.error("Error playing camera video:", e);
            });
          };
        }
        
        streamRef.current = stream;
        setIsCameraOn(true);
        setError(null);
        console.log("Camera toggled on successfully");
      } catch (err) {
        console.error("Error accessing camera:", err);
        setError("Could not access camera. Please check permissions.");
      }
    }
  };

  // Handle recording state
  useEffect(() => {
    if (isRecording) {
      startRecording();
    } else {
      stopRecording();
    }
  }, [isRecording]);

  // Start recording
  const startRecording = () => {
    if (!streamRef.current) {
      setError("Camera is not available for recording");
      onRecordingStateChange(false);
      return;
    }

    chunksRef.current = [];
    
    try {
      const mediaRecorder = new MediaRecorder(streamRef.current);
      
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };
      
      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        if (onVideoSaved) {
          onVideoSaved(blob);
        }
      };
      
      mediaRecorder.start();
      mediaRecorderRef.current = mediaRecorder;
    } catch (err) {
      console.error("Error starting recording:", err);
      setError("Failed to start recording. Please try again.");
      onRecordingStateChange(false);
    }
  };

  // Stop recording
  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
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
          onClick={toggleCamera}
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