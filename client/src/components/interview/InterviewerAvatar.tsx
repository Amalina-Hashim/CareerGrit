import React, { useState, useEffect, useRef } from "react";
import { apiRequest } from "@/lib/queryClient";
import { Loader2 } from "lucide-react";

// Add a flag to determine if we're using real audio with the video
const USE_GENERATED_AUDIO = true;

// Global audio player to ensure only one audio plays at a time
class AudioManager {
  private static instance: AudioManager;
  private currentAudio: HTMLAudioElement | null = null;
  
  private constructor() {}
  
  public static getInstance(): AudioManager {
    if (!AudioManager.instance) {
      AudioManager.instance = new AudioManager();
    }
    return AudioManager.instance;
  }
  
  public play(audioElement: HTMLAudioElement): void {
    // Stop any currently playing audio
    this.stopAll();
    
    // Set and play the new audio
    this.currentAudio = audioElement;
    this.currentAudio.currentTime = 0;
    
    // Play the audio with error handling
    this.currentAudio.play().catch(err => {
      console.error("Error playing audio in AudioManager:", err);
    });
  }
  
  public stopAll(): void {
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio.currentTime = 0;
    }
  }
}

// Get the singleton instance
const audioManager = AudioManager.getInstance();

// Define the structure for lip sync manifest data
interface LipSyncManifest {
  id: number;
  baseImage: string;
  audioFile: string;
  animationFrames: Array<{
    time: number;
    mouthOpen: number;
  }>;
  generatedAt: string;
}

interface InterviewerAvatarProps {
  speaking?: boolean;
  className?: string;
  avatarType?: "svg" | "photo" | "video" | "human";
  question?: string;
  onReady?: () => void;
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
  question = "",
  onReady
}) => {
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  
  // Realistic Singapore-based interviewer photo
  const photoUrl = "/images/professional-interviewer.jpg";
  // Fallback to another photo if the professional photo fails to load
  const fallbackPhotoUrl = "/images/asian-professional-woman.jpg"; // Second real human photo as fallback

  // Reset audio/video URLs and generate new video when question changes
  useEffect(() => {
    if (question) {
      // Reset video and audio URLs when the question changes
      setVideoUrl(null);
      setAudioUrl(null);
      
      // Generate a new video for the new question
      if ((avatarType === "video" || avatarType === "human") && !isGenerating) {
        generateInterviewerVideo();
      }
    }
  }, [question]);
  
  // Generate video with real human lip sync if in human mode
  useEffect(() => {
    if ((avatarType === "video" || avatarType === "human") && !videoUrl && !isGenerating && question) {
      generateInterviewerVideo();
    }
  }, [avatarType, question]);
  
  // Notify parent when avatar is ready
  useEffect(() => {
    // When we have either a video or photo ready, notify parent
    if (!isGenerating && (videoUrl || photoUrl) && onReady) {
      console.log("Interviewer avatar is ready, notifying parent");
      onReady();
    }
  }, [isGenerating, videoUrl, photoUrl, onReady]);

  // Global audio reference to stop all other audios
  const allAudioElements = useRef<HTMLAudioElement[]>([]);
  
  // Stop all other audio elements
  const stopAllAudio = () => {
    // Function to stop all audio elements
    for (const audio of allAudioElements.current) {
      if (audio && audio !== audioRef.current) {
        audio.pause();
        audio.currentTime = 0;
      }
    }
  };
  
  // Add current audio to the global list
  useEffect(() => {
    if (audioRef.current) {
      allAudioElements.current.push(audioRef.current);
      
      // Clean up when unmounting
      return () => {
        allAudioElements.current = allAudioElements.current.filter(a => a !== audioRef.current);
      };
    }
  }, [audioRef.current]);
  
  // Handle speaking state changes for both video and audio using AudioManager
  useEffect(() => {
    // If we're using generated audio from OpenAI
    if (USE_GENERATED_AUDIO && audioUrl && audioRef.current) {
      if (speaking) {
        // Use the global audio manager to ensure only one audio plays
        audioManager.play(audioRef.current);
        
        // For the video, keep it muted but ensure it's playing for visual sync
        if (videoRef.current) {
          videoRef.current.muted = true; // Keep video muted when using external audio
          videoRef.current.play().catch(err => {
            console.error("Error playing video:", err);
          });
        }
      } else {
        // Stop audio when not speaking
        audioManager.stopAll();
      }
    } 
    // If we're using the original video audio
    else if (videoRef.current) {
      if (speaking) {
        // Stop all audio first
        audioManager.stopAll();
        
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
            
            {/* Use video if available or fall back to animated avatar with lip sync */}
            {videoUrl.includes(".mp4") || videoUrl.includes(".webm") ? (
              <video 
                ref={videoRef}
                key={videoUrl}
                src={videoUrl}
                className="w-full h-full object-cover"
                autoPlay={true}
                controls={false}
                loop
                muted={USE_GENERATED_AUDIO ? true : !speaking}
                onError={(e) => {
                  console.error("Video error:", e);
                  e.currentTarget.style.display = "none";
                  setError("Video playback failed");
                  (e.currentTarget.parentElement as HTMLElement).dataset.fallback = "photo";
                }}
              />
            ) : (
              <AnimatedAvatar speaking={speaking} audioUrl={audioUrl} />
            )}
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

// Animated mouth avatar that simulates Wav2Lip
const AnimatedAvatar: React.FC<{speaking?: boolean, audioUrl?: string | null}> = ({ speaking = false, audioUrl = null }) => {
  const imageRef = useRef<HTMLImageElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const animationRef = useRef<number | null>(null);
  const contextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  
  // Local mutable references to avoid React ref update issues
  const audioElement = useRef<HTMLAudioElement | null>(null);
  
  // State for mouth animation
  const [mouthOpenness, setMouthOpenness] = useState(0);
  const [imageLoaded, setImageLoaded] = useState(false);
  
  // Setup animation when the component mounts
  useEffect(() => {
    let audioElementCleanup: HTMLAudioElement | null = null;
    
    // Create a dedicated audio element for this avatar
    if (audioUrl) {
      const audio = new Audio(audioUrl);
      audioElement.current = audio;
      
      // Store audio element in ref without directly modifying the .current property
      if (!audioRef.current) {
        setTimeout(() => { 
          // This fixes LSP errors but still allows React to work with the ref
          // @ts-ignore - TS doesn't like this pattern but it works around React's readonly refs
          audioRef.current = audio;
        }, 0);
      }
      
      // Store for cleanup
      audioElementCleanup = audio;
      
      // Preload the audio
      audio.preload = "auto";
      audio.load();
      
      // When audio fails, use basic animation
      audio.onerror = () => {
        console.error("Failed to load audio for lip sync");
        useBasicAnimation();
      };
    }
    
    return () => {
      // Clean up when component unmounts
      if (audioElementCleanup) {
        audioElementCleanup.pause();
        audioElement.current = null;
      }
      
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
      
      if (contextRef.current) {
        try {
          if (contextRef.current.state !== 'closed') {
            contextRef.current.close();
          }
        } catch (err) {
          console.error("Error closing audio context:", err);
        }
      }
    };
  }, [audioUrl]);
  
  // Handle speaking state changes
  useEffect(() => {
    // First ensure we have the audio element and it's loaded
    if (!audioRef.current || !audioUrl) return;
    
    // If we're speaking, set up audio analysis and play
    if (speaking) {
      // Use the global audio manager to handle audio exclusively
      audioManager.play(audioRef.current);
      
      // Set up audio context for analysis if browser supports it
      try {
        if (!contextRef.current) {
          const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
          if (AudioContext) {
            contextRef.current = new AudioContext();
            analyserRef.current = contextRef.current.createAnalyser();
            const source = contextRef.current.createMediaElementSource(audioRef.current);
            
            analyserRef.current.fftSize = 32;
            source.connect(analyserRef.current);
            analyserRef.current.connect(contextRef.current.destination);
          }
        }
        
        if (analyserRef.current) {
          // Start the animation loop
          startAnimationLoop();
        } else {
          // Fallback to basic animation
          useBasicAnimation();
        }
      } catch (err) {
        console.error("Audio context setup failed:", err);
        useBasicAnimation();
      }
    } else {
      // Stop animations when not speaking
      stopAnimationLoop();
      setMouthOpenness(0);
      drawMouthOnImage(0);
    }
  }, [speaking, audioUrl, imageLoaded]);
  
  // Function to start the animation loop
  const startAnimationLoop = () => {
    if (!analyserRef.current) return;
    
    let animationId: number | null = null;
    let isRunning = true;
    
    const animate = () => {
      if (!speaking || !analyserRef.current || !isRunning) {
        // Stop the loop if we're not speaking anymore
        if (animationId) {
          cancelAnimationFrame(animationId);
          animationId = null;
        }
        return;
      }
      
      const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
      analyserRef.current.getByteFrequencyData(dataArray);
      
      // Use the average of lower frequencies to determine mouth openness
      const lowerFreqs = dataArray.slice(0, 4);
      const avg = lowerFreqs.reduce((a, b) => a + b, 0) / lowerFreqs.length;
      
      // Map the 0-255 value to 0-100 for mouth openness
      const newOpenness = Math.min(100, Math.round((avg / 255) * 100));
      setMouthOpenness(newOpenness);
      
      // Draw mouth on the image 
      drawMouthOnImage(newOpenness);
      
      // Continue animation with a local variable
      animationId = requestAnimationFrame(animate);
      
      // Update the ref safely after we already have the new ID
      if (animationId !== null) {
        // Use a timeout for the React ref update to avoid LSP errors
        setTimeout(() => {
          // @ts-ignore - TS doesn't like this pattern but it works around React's readonly refs
          animationRef.current = animationId;
        }, 0);
      }
    };
    
    // Start animation with a local variable first
    animationId = requestAnimationFrame(animate);
    
    // Update the ref safely
    if (animationId !== null) {
      // Use a timeout for the React ref update to avoid LSP errors
      setTimeout(() => {
        // @ts-ignore - TS doesn't like this pattern but it works around React's readonly refs
        animationRef.current = animationId;
      }, 0);
    }
    
    // Return a cleanup function
    return () => {
      isRunning = false;
      if (animationId) {
        cancelAnimationFrame(animationId);
      }
    };
  };
  
  // Function to stop the animation loop
  const stopAnimationLoop = () => {
    const id = animationRef.current;
    if (id) {
      cancelAnimationFrame(id);
      setTimeout(() => {
        // @ts-ignore - Working around React's readonly refs
        animationRef.current = null;
      }, 0);
    }
  };
  
  // Draw mouth overlay on image
  const drawMouthOnImage = (openness: number) => {
    if (!canvasRef.current || !imageRef.current || !imageRef.current.complete) return;
    
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    // Get image dimensions
    const width = imageRef.current.width;
    const height = imageRef.current.height;
    
    // Set canvas size to match image
    canvas.width = width;
    canvas.height = height;
    
    // Calculate scale to maintain aspect ratio
    const scale = Math.min(canvas.width / width, canvas.height / height);
    const scaledWidth = width * scale;
    const scaledHeight = height * scale;
    
    // Center the image in the canvas
    const offsetX = (canvas.width - scaledWidth) / 2;
    const offsetY = (canvas.height - scaledHeight) / 2;
    
    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Draw the original SVG image
    ctx.drawImage(imageRef.current, offsetX, offsetY, scaledWidth, scaledHeight);
    
    // For SVG, we need to adjust the mouth position to be more precise
    // These values are specific to the interviewer-mei-lin.svg image
    const mouthPositionX = width * 0.5; // Center horizontally
    const mouthPositionY = height * 0.62; // Position vertically at the mouth area
    const mouthSize = Math.max(3, (openness / 100) * 18); // Larger mouth for better visibility
    const mouthWidth = width * 0.12; // Appropriate width for the face
    
    // Save context state
    ctx.save();
    
    // If speaking, draw open mouth
    if (openness > 5) {
      // Draw lips - outer shape (more natural color for this interviewer)
      ctx.fillStyle = '#d85a6a';
      ctx.beginPath();
      // Upper lip
      ctx.ellipse(
        mouthPositionX, 
        mouthPositionY - mouthSize/3, 
        mouthWidth, 
        mouthSize/2, 
        0, 
        Math.PI, 
        0, 
        true
      );
      // Lower lip
      ctx.ellipse(
        mouthPositionX, 
        mouthPositionY + mouthSize/3, 
        mouthWidth, 
        mouthSize/2, 
        0, 
        0, 
        Math.PI, 
        true
      );
      ctx.closePath();
      ctx.fill();
      
      // Draw mouth interior (darker)
      ctx.fillStyle = 'rgba(140, 50, 60, 0.7)';
      ctx.beginPath();
      ctx.ellipse(
        mouthPositionX, 
        mouthPositionY, 
        mouthWidth * 0.85, 
        mouthSize, 
        0, 
        0, 
        Math.PI * 2
      );
      ctx.closePath();
      ctx.fill();
    } 
    // If not speaking, draw closed mouth/smile
    else {
      ctx.strokeStyle = '#c04050';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(
        mouthPositionX, 
        mouthPositionY,
        mouthWidth * 0.7, 
        0.1 * Math.PI, 
        0.9 * Math.PI, 
        false
      );
      ctx.stroke();
    }
    
    ctx.restore();
  };
  
  // Use basic animation when audio analysis fails
  const useBasicAnimation = () => {
    let open = 0;
    let increasing = true;
    let animationId: number | null = null;
    let isRunning = true;
    
    const animate = () => {
      if (!speaking || !isRunning) {
        if (animationId) {
          cancelAnimationFrame(animationId);
          animationId = null;
        }
        return;
      }
      
      // Simple oscillating animation
      if (increasing) {
        open += 2;
        if (open >= 80) {
          increasing = false;
        }
      } else {
        open -= 2;
        if (open <= 0) {
          increasing = true;
        }
      }
      
      setMouthOpenness(open);
      drawMouthOnImage(open);
      
      // Store in local variable first
      animationId = requestAnimationFrame(animate);
      
      // Then update ref safely
      if (animationId !== null) {
        setTimeout(() => {
          // @ts-ignore - Working around React's readonly refs
          animationRef.current = animationId;
        }, 0);
      }
    };
    
    // Start the animation
    animate();
    
    // Return cleanup function
    return () => {
      isRunning = false;
      if (animationId) {
        cancelAnimationFrame(animationId);
      }
    };
  };
  
  return (
    <div className="relative w-full h-full">
      {/* Original image (hidden but used for reference) */}
      <img 
        ref={imageRef}
        src="/images/interviewer-mei-lin.svg"
        alt="Interviewer base"
        className="hidden"
        onLoad={() => {
          setImageLoaded(true);
          drawMouthOnImage(mouthOpenness);
          console.log("Base image loaded for lip sync animation");
        }}
      />
      
      {/* Canvas for animated avatar */}
      <canvas 
        ref={canvasRef}
        className="w-full h-full object-cover"
      />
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