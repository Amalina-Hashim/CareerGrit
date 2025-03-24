import React, { useState, useEffect } from "react";
import { apiRequest } from "@/lib/queryClient";
import { Loader2 } from "lucide-react";

interface InterviewerAvatarProps {
  speaking?: boolean;
  className?: string;
  avatarType?: "svg" | "photo" | "video";
}

interface SoraVideoResponse {
  url: string;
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
  avatarType = "photo"
}) => {
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Realistic Singapore-based interviewer photo (using SVG as a placeholder)
  const photoUrl = "/interviewer-mei-lin.svg";

  // Generate video with Sora if in video mode
  useEffect(() => {
    if (avatarType === "video" && !videoUrl && !isGenerating) {
      generateInterviewerVideo();
    }
  }, [avatarType]);
  
  async function generateInterviewerVideo() {
    try {
      setIsGenerating(true);
      setError(null);
      
      // Generate realistic Singaporean Chinese female interviewer video
      const response = await apiRequest({
        url: "/api/tools/generate-interviewer-video",
        method: "POST",
        body: {
          prompt: "A professional Chinese Singaporean female interviewer in her 30s speaking to the camera in a corporate office environment. She is wearing formal business attire and looks confident and approachable. The video should appear natural and realistic, with subtle head movements and facial expressions typical of someone conducting a job interview.",
          duration: 10,
          resolution: "720p",
          style: "realistic",
          context: {
            interviewType: "behavioral",
            setting: "office",
            interviewer: {
              gender: "female",
              ethnicity: "chinese",
              age: "middle-aged",
              style: "professional"
            }
          }
        }
      });
      
      console.log("API response:", response);
      
      if (response && response.url) {
        console.log("Setting video URL to:", response.url);
        setVideoUrl(response.url);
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

  // Render different avatar types
  if (avatarType === "photo") {
    return (
      <div className={`relative rounded-full overflow-hidden ${className}`}>
        <img 
          src={photoUrl} 
          alt="Mei Lin - Interviewer"
          className="w-full h-full object-cover"
          onError={(e) => {
            // Fallback to SVG if image fails to load
            e.currentTarget.style.display = "none";
            // Set to SVG mode if avatar image is not available
            (e.currentTarget.parentElement as HTMLElement).dataset.fallback = "svg";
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
  } else if (avatarType === "video") {
    return (
      <div className={`relative rounded-full overflow-hidden ${className}`}>
        {isGenerating ? (
          <div className="w-full h-full flex items-center justify-center bg-gray-100">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <span className="ml-2 text-sm text-gray-600">Generating video...</span>
          </div>
        ) : videoUrl ? (
          <>
            <video 
              key={videoUrl} /* Add key to force re-render when URL changes */
              src={videoUrl}
              className="w-full h-full object-cover"
              autoPlay={true}
              controls /* Add controls for debugging */
              loop
              muted={!speaking} /* Only mute when not speaking */
              onError={(e) => {
                console.error("Video error:", e);
                // Fallback to photo if video fails to load
                e.currentTarget.style.display = "none";
                setError("Video playback failed");
                // Revert to photo mode
                (e.currentTarget.parentElement as HTMLElement).dataset.fallback = "photo";
              }}
              onLoad={() => console.log("Video loaded successfully")}
            />
            <div className="absolute bottom-0 left-0 bg-black bg-opacity-50 text-white text-xs p-1">
              {videoUrl}
            </div>
          </>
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
          />
        )}
        
        {/* Speaking indicator */}
        {speaking && <SpeakingIndicator />}
      </div>
    );
  } else {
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