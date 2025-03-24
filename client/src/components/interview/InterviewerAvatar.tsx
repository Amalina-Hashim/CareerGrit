import React, { useState, useEffect, useRef } from "react";
import { apiRequest } from "@/lib/queryClient";
import { Loader2 } from "lucide-react";

// Add a flag to determine if we're using real audio with the video
const USE_GENERATED_AUDIO = true;

interface InterviewerAvatarProps {
  speaking?: boolean;
  className?: string;
  avatarType?: "svg" | "photo" | "video" | "human";
  question?: string;
}

interface VideoResponse {
  url: string;
  audioUrl?: string; // The URL for the generated audio file
  duration: number;
  prompt: string;
  metadata: {
    resolution: string;
    format: string;
    fileSize: number;
  };
}

export const InterviewerAvatar: React.FC<InterviewerAvatarProps> = ({ 
  speaking = false,
  className = "",
  avatarType = "human", // Default to human avatar now
  question = ""
}) => {
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  
  // Realistic Singapore-based interviewer photo
  const photoUrl = "/images/professional-interviewer.jpg";
  // Fallback to SVG if the professional photo fails to load
  const fallbackPhotoUrl = "/images/interviewer-mei-lin.svg";

  // Reset audio/video URLs when question changes
  useEffect(() => {
    if (question) {
      // Reset video and audio URLs when the question changes
      setVideoUrl(null);
      setAudioUrl(null);
    }
  }, [question]);
  
  // Generate video with real human lip sync if in human mode
  useEffect(() => {
    if ((avatarType === "video" || avatarType === "human") && !videoUrl && !isGenerating && question) {
      generateInterviewerVideo();
    }
  }, [avatarType, question]);
  
  // Handle speaking state changes for both video and audio
  useEffect(() => {
    // If we're using generated audio from OpenAI
    if (USE_GENERATED_AUDIO && audioUrl && audioRef.current) {
      if (speaking) {
        // Play the audio when speaking starts
        audioRef.current.currentTime = 0; // Reset audio to start
        audioRef.current.play().catch(err => {
          console.error("Error playing audio:", err);
        });
        
        // For the video, keep it muted but ensure it's playing for visual sync
        if (videoRef.current) {
          videoRef.current.muted = true; // Keep video muted when using external audio
          videoRef.current.play().catch(err => {
            console.error("Error playing video:", err);
          });
        }
      } else {
        // Pause audio when not speaking
        audioRef.current.pause();
      }
    } 
    // If we're using the original video audio
    else if (videoRef.current) {
      if (speaking) {
        videoRef.current.muted = false;
        videoRef.current.play().catch(err => {
          console.error("Error playing video:", err);
        });
      } else {
        videoRef.current.muted = true;
      }
    }
  }, [speaking, audioUrl]);
  
  async function generateInterviewerVideo() {
    try {
      setIsGenerating(true);
      setError(null);
      
      // Generate realistic human interviewer with lip sync
      const response = await apiRequest<VideoResponse>({
        url: "/api/tools/generate-interviewer-video",
        method: "POST",
        body: {
          prompt: "A professional Chinese Singaporean female interviewer in her 30s speaking to the camera in a corporate office environment. She is wearing formal business attire and looks confident and approachable.",
          question: question || "Tell me about yourself and your experience.",
        }
      });
      
      console.log("API response:", response);
      
      if (response && response.url) {
        console.log("Setting video URL to:", response.url);
        setVideoUrl(response.url);
        
        // If we have an audio URL from the server, set it
        if (response.audioUrl) {
          console.log("Setting audio URL to:", response.audioUrl);
          setAudioUrl(response.audioUrl);
        }
      } else {
        console.error("No valid URL in response:", response);
        setError("Invalid response from server");
      }
    } catch (err) {
      console.error("Error generating interviewer video:", err);
      setError("Failed to generate interviewer video");
    } finally {
      setIsGenerating(false);
    }
  }

  // Human avatar with lip sync
  if (avatarType === "human") {
    return (
      <div className={`relative rounded-md overflow-hidden ${className}`}>
        {isGenerating ? (
          <div className="w-full h-full flex items-center justify-center bg-gray-100">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <span className="ml-2 text-sm text-gray-600">Generating human interviewer...</span>
          </div>
        ) : videoUrl ? (
          <div className="relative">
            {/* Hidden audio element for OpenAI generated speech */}
            {USE_GENERATED_AUDIO && audioUrl && (
              <audio 
                ref={audioRef}
                src={audioUrl}
                onError={(e) => {
                  console.error("Audio error:", e);
                  setError("Audio playback failed, falling back to video audio");
                }}
              />
            )}
            
            <video 
              ref={videoRef}
              key={videoUrl} /* Add key to force re-render when URL changes */
              src={videoUrl}
              className="w-full h-full object-cover"
              autoPlay={true}
              controls={false} /* Hide controls in production */
              loop
              muted={USE_GENERATED_AUDIO ? true : !speaking} /* Always mute when using external audio */
              onError={(e) => {
                console.error("Video error:", e);
                // Fallback to photo if video fails to load
                e.currentTarget.style.display = "none";
                setError("Video playback failed");
                (e.currentTarget.parentElement?.parentElement as HTMLElement).dataset.fallback = "photo";
              }}
            />
            {/* Speaking indicator */}
            {speaking && <SpeakingIndicator />}
          </div>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gray-100">
            {error ? (
              <>
                <p className="text-sm text-red-500 mb-2">{error}</p>
                <button 
                  onClick={generateInterviewerVideo}
                  className="px-2 py-1 text-xs bg-primary text-white rounded-md"
                >
                  Try Again
                </button>
              </>
            ) : (
              <img 
                src={photoUrl} 
                alt="Mei Lin - Interviewer"
                className="w-full h-full object-cover"
                onError={(e) => {
                  console.error("Photo failed to load, using fallback");
                  // Try the fallback photo
                  (e.currentTarget as HTMLImageElement).src = fallbackPhotoUrl;
                }}
              />
            )}
          </div>
        )}
        
        {/* Fallback photo if video fails */}
        {document.querySelector(`[data-fallback="photo"]`) && (
          <div className="absolute inset-0">
            <img 
              src={photoUrl} 
              alt="Mei Lin - Interviewer"
              className="w-full h-full object-cover"
              onError={(e) => {
                console.error("Fallback photo failed to load, using SVG fallback");
                (e.currentTarget as HTMLImageElement).src = fallbackPhotoUrl;
              }}
            />
            {speaking && <SpeakingIndicator />}
          </div>
        )}
      </div>
    );
  }
  // Photo avatar
  else if (avatarType === "photo") {
    return (
      <div className={`relative rounded-full overflow-hidden ${className}`}>
        <img 
          src={photoUrl} 
          alt="Mei Lin - Interviewer"
          className="w-full h-full object-cover"
          onError={(e) => {
            console.error("Photo failed to load, using fallback");
            // Try the fallback photo instead
            (e.currentTarget as HTMLImageElement).src = fallbackPhotoUrl;
            // If that also fails, then fallback to SVG
            (e.currentTarget as HTMLImageElement).onerror = () => {
              e.currentTarget.style.display = "none";
              (e.currentTarget.parentElement as HTMLElement).dataset.fallback = "svg";
            };
          }}
        />
        
        {/* Fallback SVG for if image fails to load */}
        {document.querySelector(`[data-fallback="svg"]`) && (
          <SvgAvatar speaking={speaking} />
        )}
        
        {/* Speaking indicator */}
        {speaking && <SpeakingIndicator />}
      </div>
    );
  } 
  // Video avatar (old implementation, keeping for fallback)
  else if (avatarType === "video") {
    return (
      <div className={`relative rounded-full overflow-hidden ${className}`}>
        {isGenerating ? (
          <div className="w-full h-full flex items-center justify-center bg-gray-100">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <span className="ml-2 text-sm text-gray-600">Generating video...</span>
          </div>
        ) : videoUrl ? (
          <div className="relative">
            {/* Hidden audio element for OpenAI generated speech */}
            {USE_GENERATED_AUDIO && audioUrl && (
              <audio 
                ref={audioRef}
                src={audioUrl}
                onError={(e) => {
                  console.error("Audio error:", e);
                  setError("Audio playback failed, falling back to video audio");
                }}
              />
            )}
            
            <video 
              ref={videoRef}
              key={videoUrl} /* Add key to force re-render when URL changes */
              src={videoUrl}
              className="w-full h-full object-cover"
              autoPlay={true}
              controls={false} /* Hide controls in production */
              loop
              muted={USE_GENERATED_AUDIO ? true : !speaking} /* Always mute when using external audio */
              onError={(e) => {
                console.error("Video error:", e);
                // Fallback to photo if video fails to load
                e.currentTarget.style.display = "none";
                setError("Video playback failed");
                // Revert to photo mode
                (e.currentTarget.parentElement as HTMLElement).dataset.fallback = "photo";
              }}
            />
          </div>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gray-100">
            {error ? (
              <>
                <p className="text-sm text-red-500 mb-2">{error}</p>
                <button 
                  onClick={generateInterviewerVideo}
                  className="px-2 py-1 text-xs bg-primary text-white rounded-md"
                >
                  Try Again
                </button>
              </>
            ) : (
              <img 
                src={photoUrl} 
                alt="Mei Lin - Interviewer"
                className="w-full h-full object-cover"
                onError={(e) => {
                  console.error("Photo failed to load, using fallback");
                  (e.currentTarget as HTMLImageElement).src = fallbackPhotoUrl;
                }}
              />
            )}
          </div>
        )}
        
        {/* Fallback photo if video fails */}
        {document.querySelector(`[data-fallback="photo"]`) && (
          <img 
            src={photoUrl} 
            alt="Mei Lin - Interviewer"
            className="w-full h-full object-cover"
            onError={(e) => {
              console.error("Photo failed to load, using fallback");
              (e.currentTarget as HTMLImageElement).src = fallbackPhotoUrl;
            }}
          />
        )}
        
        {/* Speaking indicator */}
        {speaking && <SpeakingIndicator />}
      </div>
    );
  } 
  // SVG avatar
  else {
    // Default to SVG avatar
    return (
      <div className={`relative ${className}`}>
        <SvgAvatar speaking={speaking} />
        {speaking && <SpeakingIndicator />}
      </div>
    );
  }
};

// Speaking animation indicator
const SpeakingIndicator: React.FC = () => {
  return (
    <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2">
      <div className="flex items-center justify-center gap-1">
        <div className="w-1 h-3 bg-primary animate-bounce" />
        <div className="w-1 h-5 bg-primary animate-bounce" style={{ animationDelay: "0.1s" }} />
        <div className="w-1 h-3 bg-primary animate-bounce" style={{ animationDelay: "0.2s" }} />
      </div>
    </div>
  );
};

// SVG avatar component
const SvgAvatar: React.FC<{speaking?: boolean}> = ({ speaking = false }) => {
  return (
    <svg
      viewBox="0 0 200 200"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-full"
    >
      {/* Background circle */}
      <circle cx="100" cy="100" r="95" fill="#f0f0f0" />
      
      {/* Face */}
      <ellipse cx="100" cy="95" rx="65" ry="75" fill="#f5d0a9" />
      
      {/* Hair */}
      <path
        d="M40 80 Q100 20 160 80 V50 Q100 -10 40 50 Z"
        fill="#1a1a1a"
      />
      
      {/* Eyes */}
      <g>
        <ellipse cx="75" cy="85" rx="8" ry={speaking ? "5" : "3"} fill="#1a1a1a" />
        <ellipse cx="125" cy="85" rx="8" ry={speaking ? "5" : "3"} fill="#1a1a1a" />
      </g>
      
      {/* Eyebrows */}
      <path d="M65 75 Q75 70 85 75" stroke="#1a1a1a" strokeWidth="2" fill="none" />
      <path d="M115 75 Q125 70 135 75" stroke="#1a1a1a" strokeWidth="2" fill="none" />
      
      {/* Nose */}
      <path d="M100 85 L97 100 L103 100 Z" fill="#e0b088" />
      
      {/* Mouth */}
      {speaking ? (
        <ellipse cx="100" cy="120" rx="15" ry="10" fill="#c1272d" />
      ) : (
        <path d="M85 120 Q100 125 115 120" stroke="#1a1a1a" strokeWidth="2" fill="none" />
      )}
      
      {/* Professional clothes */}
      <path
        d="M50 150 V200 H150 V150 Q125 170 100 155 Q75 170 50 150 Z"
        fill="#3b5998"
      />
      <path
        d="M85 155 V180 H115 V155 Z"
        fill="white"
      />
    </svg>
  );
};