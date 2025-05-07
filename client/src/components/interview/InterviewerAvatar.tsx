import React, { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { apiRequest } from '@/lib/queryClient';

// Create a global cache for avatar video and audio resources
// This ensures we only load these resources once per session
type VideoCache = {
  videoUrl: string | null;
  audioUrl: string | null;
  loaded: boolean;
  loading: boolean;
  onLoadCallbacks: Array<() => void>;
};

const interviewerVideoCache: VideoCache = {
  videoUrl: null,
  audioUrl: null,
  loaded: false,
  loading: false,
  onLoadCallbacks: [],
};

// Global audio manager to prevent multiple audio playback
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
    this.stopAll();
    this.currentAudio = audioElement;
    
    // First, set up the audio element for successful playback
    audioElement.preload = "auto";
    
    // Add a small delay to ensure the audio is properly loaded
    setTimeout(() => {
      // Try to play with enhanced error handling
      audioElement.play()
        .then(() => {
          console.log("Audio playback started successfully");
        })
        .catch(err => {
          console.error("Error playing audio:", err);
          
          // Try one more time with user interaction simulation
          document.addEventListener('click', function resumeAudio() {
            audioElement.play()
              .then(() => {
                console.log("Audio playback resumed after user interaction");
                document.removeEventListener('click', resumeAudio);
              })
              .catch(newErr => {
                console.error("Still unable to play audio after user interaction:", newErr);
              });
          }, { once: true });
        });
    }, 200);
  }

  public stopAll(): void {
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio.currentTime = 0;
      this.currentAudio = null;
    }
  }
}

// Get the singleton audio manager
const audioManager = AudioManager.getInstance();

// For video response type
interface VideoResponse {
  url: string;
  audioUrl?: string;
  duration: number;
  prompt: string;
  metadata: {
    resolution: string;
    format: string;
    fileSize: number;
  };
}

// Whether to use generated audio from OpenAI or audio from the video
const USE_GENERATED_AUDIO = true;

interface InterviewerAvatarProps {
  speaking?: boolean;
  className?: string;
  avatarType?: "svg" | "photo" | "video" | "human";
  question?: string;
  onReady?: () => void;
  onFinishedSpeaking?: () => void;
}

export const InterviewerAvatar: React.FC<InterviewerAvatarProps> = ({ 
  speaking = false, 
  className = '',
  avatarType = "svg",
  question,
  onReady,
  onFinishedSpeaking
}) => {
  // State to manage the avatar and its rendering
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [mouthOpenness, setMouthOpenness] = useState<number>(0);
  const [imageLoaded, setImageLoaded] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const animationRef = useRef<number | null>(null);
  const contextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  
  // Realistic Singapore-based interviewer photo - updated with new image
  const photoUrl = "/images/asian-interviewer-headphones.png";
  // Fallback to another photo if the professional photo fails to load
  const fallbackPhotoUrl = "/images/professional-interviewer.jpg"; // Second real human photo as fallback

  // When question changes, only reset audio, keep video loaded
  useEffect(() => {
    if (question) {
      // Only reset audio URL when the question changes
      // Keep video URL to reuse the same video for performance
      setAudioUrl(null);
      
      // Generate new audio for the new question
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
      // Small delay to ensure video load completes
      setTimeout(() => {
        if (onReady) onReady();
      }, 500);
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
  
  // Track playback attempts for retry mechanism
  const playbackAttempts = useRef(0);
  const maxPlaybackAttempts = 3;
  
  // Function to retry video playback with exponential backoff
  const retryVideoPlayback = (videoElement: HTMLVideoElement | null, attempt = 0) => {
    if (!videoElement) {
      console.error("Cannot retry video playback - no video element provided");
      return;
    }
    
    if (attempt >= maxPlaybackAttempts) {
      console.error("Max video playback attempts reached, giving up");
      return;
    }
    
    const backoffDelay = Math.pow(2, attempt) * 300; // 300ms, 600ms, 1200ms
    console.log(`Retry video playback attempt ${attempt + 1} after ${backoffDelay}ms`);
    
    setTimeout(() => {
      videoElement.play()
        .then(() => {
          console.log("Video playback successful on retry", attempt + 1);
          playbackAttempts.current = 0; // Reset counter on success
        })
        .catch(err => {
          console.error(`Video playback failed on retry ${attempt + 1}:`, err);
          retryVideoPlayback(videoElement, attempt + 1);
        });
    }, backoffDelay);
  };
  
  // Handle speaking state changes for both video and audio using AudioManager
  useEffect(() => {
    console.log("Speaking state changed to:", speaking, "with audioUrl:", audioUrl ? "exists" : "none");
    
    // If we're using generated audio from OpenAI
    if (USE_GENERATED_AUDIO && audioUrl && audioRef.current) {
      if (speaking) {
        console.log("Playing generated audio with video sync");
        // Use the global audio manager to ensure only one audio plays
        audioManager.play(audioRef.current);
        
        // Setup audio event listeners for completion
        const audioElement = audioRef.current;
        
        // Clear any previous event listeners
        audioElement.onended = null;
        
        // Add event listener for when audio ends - this is the reliable source of animation ending
        audioElement.onended = () => {
          console.log("Audio playback completed - this should trigger animation end");
          // Stop the video too when audio ends
          if (videoRef.current) {
            videoRef.current.pause();
          }
          
          // Add a small delay to ensure any text animation has finished
          // This is important to prevent the interviewer from being cut off mid-speech
          setTimeout(() => {
            // We now need to signal that the ENTIRE speaking is done including animation
            console.log("Notifying parent that speaking has TRULY finished");
            if (onReady) onReady();  // Old notification for avatar ready
            
            // THIS IS THE CRITICAL FIX:
            // Use proper timing to signal that speaking is complete
            if (speaking) {
              // Signal to the parent that speaking is done
              if (onFinishedSpeaking) {
                console.log("Audio & Animation COMPLETE - Calling onFinishedSpeaking callback");
                onFinishedSpeaking();
              }
            }
          }, 1000); // Longer delay to ensure all animations are complete
        };
        
        // Add error handling for audio playback
        audioElement.onerror = (error) => {
          console.error("Audio playback error:", error);
          // If audio fails, unmute the video to fall back to video audio
          if (videoRef.current) {
            console.log("Falling back to video audio");
            videoRef.current.muted = false;
          }
        };
        
        // For the video, keep it muted but ensure it's playing for visual sync
        if (videoRef.current) {
          videoRef.current.muted = true; // Keep video muted when using external audio
          videoRef.current.play().catch(err => {
            console.error("Error playing video:", err);
            // Auto-retry video playback
            retryVideoPlayback(videoRef.current);
          });
        }
      } else {
        // Stop audio when not speaking
        console.log("Stopping audio (not speaking)");
        audioManager.stopAll();
        
        // Also pause the video when not speaking
        if (videoRef.current) {
          videoRef.current.pause();
        }
      }
    } 
    // If we're using the original video audio
    else if (videoRef.current) {
      if (speaking) {
        console.log("Playing video with original audio");
        // Stop all audio first
        audioManager.stopAll();
        
        videoRef.current.muted = false;
        videoRef.current.play().catch(err => {
          console.error("Error playing video:", err);
          // Auto-retry video playback
          retryVideoPlayback(videoRef.current);
        });
      } else {
        console.log("Pausing video (not speaking)");
        videoRef.current.muted = true;
        videoRef.current.pause(); // Pause the video when not speaking
      }
    }
    
    // Cleanup function to handle component unmount or speaking state change
    return () => {
      if (audioRef.current) {
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
      }
    };
  }, [speaking, audioUrl]);
  
  async function generateInterviewerVideo() {
    try {
      setIsGenerating(true);
      setError(null);
      
      // Use the HD video of the Asian interviewer directly
      const useDirectVideo = true; // Set to true to use the direct video from public folder
      
      // Check if we already have video loaded in cache
      if (interviewerVideoCache.loaded) {
        console.log("Using cached video:", interviewerVideoCache.videoUrl);
        // Use cached video and audio URLs
        setVideoUrl(interviewerVideoCache.videoUrl);
        
        // Only generate new audio for this question
        const response = await apiRequest<VideoResponse>({
          url: "/api/tools/generate-interviewer-video",
          method: "POST",
          body: {
            prompt: "Use audio only",
            question: question || "Tell me about yourself and your experience.",
          }
        });
        
        // Set new audio URL for this question
        if (response && response.audioUrl) {
          console.log("Setting audio URL to:", response.audioUrl);
          setAudioUrl(response.audioUrl);
        }
        
        // Signal that avatar is ready immediately since video is already loaded
        if (onReady) onReady();
      }
      // Check if someone else is already loading the video
      else if (interviewerVideoCache.loading) {
        console.log("Video is already being loaded, waiting...");
        // Register callback for when video finishes loading
        interviewerVideoCache.onLoadCallbacks.push(() => {
          setVideoUrl(interviewerVideoCache.videoUrl);
          
          // Generate audio for this specific question
          apiRequest<VideoResponse>({
            url: "/api/tools/generate-interviewer-video",
            method: "POST",
            body: {
              prompt: "Use audio only",
              question: question || "Tell me about yourself and your experience.",
            }
          }).then(response => {
            if (response && response.audioUrl) {
              console.log("Setting audio URL to:", response.audioUrl);
              setAudioUrl(response.audioUrl);
            }
            if (onReady) onReady();
          });
        });
      }
      // Need to load video for the first time
      else if (useDirectVideo) {
        // Mark that we're loading the video to prevent duplicates
        interviewerVideoCache.loading = true;
        
        // Use the HD Asian interviewer video directly without API call for video
        const videoPath = "/videos/asian-interviewer-hd.mp4";
        
        // Generate audio using the API
        const response = await apiRequest<VideoResponse>({
          url: "/api/tools/generate-interviewer-video",
          method: "POST",
          body: {
            prompt: "Use audio only",
            question: question || "Tell me about yourself and your experience.",
          }
        });
        
        // Set the video URL to our mock interview video
        console.log("Using mock interview video:", videoPath);
        setVideoUrl(videoPath);
        
        // Update cache with video URL
        interviewerVideoCache.videoUrl = videoPath;
        
        // If we have an audio URL from the server, set it
        if (response && response.audioUrl) {
          console.log("Setting audio URL to:", response.audioUrl);
          setAudioUrl(response.audioUrl);
        }
        
        // Mark cache as loaded and no longer loading
        interviewerVideoCache.loaded = true;
        interviewerVideoCache.loading = false;
        
        // Notify any callbacks waiting for the video
        interviewerVideoCache.onLoadCallbacks.forEach(callback => callback());
        interviewerVideoCache.onLoadCallbacks = [];
        
        // Signal that avatar is ready for interaction
        if (onReady) onReady();
      } else {
        // Mark that we're loading the video
        interviewerVideoCache.loading = true;
        
        // Fallback to API-based approach if needed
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
          
          // Update cache with video URL
          interviewerVideoCache.videoUrl = response.url;
          
          // If we have an audio URL from the server, set it
          if (response.audioUrl) {
            console.log("Setting audio URL to:", response.audioUrl);
            setAudioUrl(response.audioUrl);
          }
          
          // Mark cache as loaded and no longer loading
          interviewerVideoCache.loaded = true;
          interviewerVideoCache.loading = false;
          
          // Notify any callbacks waiting for the video
          interviewerVideoCache.onLoadCallbacks.forEach(callback => callback());
          interviewerVideoCache.onLoadCallbacks = [];
        } else {
          console.error("No valid URL in response:", response);
          setError("Invalid response from server");
          
          // Reset loading state
          interviewerVideoCache.loading = false;
        }
      }
    } catch (err) {
      console.error("Error generating interviewer video:", err);
      setError("Failed to generate interviewer video");
      
      // Reset loading state on error
      interviewerVideoCache.loading = false;
    } finally {
      setIsGenerating(false);
    }
  }

  // Draw mouth overlay on image with better animation for human photos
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
    
    // Draw the original image
    ctx.drawImage(imageRef.current, offsetX, offsetY, scaledWidth, scaledHeight);
    
    // Determine if we're using a human photo by checking the image source
    const isHumanPhoto = imageRef.current.src.includes('professional-interviewer.jpg') || 
                         imageRef.current.src.includes('asian-professional-woman.jpg') ||
                         imageRef.current.src.includes('asian-interviewer-professional.jpg') ||
                         imageRef.current.src.includes('new-asian-interviewer-still.jpg') ||
                         imageRef.current.src.includes('asian-interviewer-headphones.png');
    
    // Use different mouth positions and animations based on image type
    let mouthPositionX, mouthPositionY, mouthSize, mouthWidth;
    
    if (isHumanPhoto) {
      // Enhanced animation for real human photos with dynamic positioning based on image
      // Use different mouth position for different images for better accuracy
      if (imageRef.current.src.includes('asian-interviewer-headphones.png')) {
        // Specific positioning for our new Asian interviewer with headphones
        mouthPositionX = width * 0.5; // Center for this image
        mouthPositionY = height * 0.52; // Position mouth higher for this specific face
        mouthWidth = width * 0.12; // Slightly wider mouth for more visible movement
        
        // Enhanced mouth animation with differentiated vowel shapes
        // This creates more realistic mouth shapes based on openness levels
        if (openness < 10) {
          // Closed mouth or near-closed (consonants like m, p, b)
          mouthSize = 0.5;
        } else if (openness < 30) {
          // Slightly open mouth (vowels like 'i' in 'bit', or consonants like 'f', 'v')
          mouthSize = 1.5 + (openness / 30);
        } else if (openness < 60) {
          // Medium open mouth (vowels like 'e' in 'bed', 'a' in 'cat')
          mouthSize = 2.5 + (openness / 30);
        } else {
          // Wide open mouth (vowels like 'a' in 'father', 'o' in 'dog')
          mouthSize = 4 + (openness / 100 * 2); // Maximum animation for emphasis
        }
      } else if (imageRef.current.src.includes('new-asian-interviewer-still.jpg')) {
        // Specific positioning for our new Asian interviewer
        mouthPositionX = width * 0.5; // Center for this image
        mouthPositionY = height * 0.54; // Position mouth a bit higher for this face
        mouthWidth = width * 0.12; // Appropriate mouth width for this face
        mouthSize = Math.max(1, (openness / 100) * 4.5); // Slightly larger animation for this face
      } else if (imageRef.current.src.includes('asian-interviewer-professional.jpg')) {
        // Specific positioning for the Asian professional interviewer
        mouthPositionX = width * 0.51; // Slightly right of center for this image
        mouthPositionY = height * 0.58; // Position at 58% from top for this specific image
        mouthWidth = width * 0.11; // Narrower mouth for this face
        mouthSize = Math.max(1, (openness / 100) * 4); // Smaller animation for realism
      } else {
        // Default positions for other human photos
        mouthPositionX = width * 0.498; // Fine-tuned horizontal center
        mouthPositionY = height * 0.62; // Lower position matches other images better
        mouthWidth = width * 0.12; // Standard mouth width
        mouthSize = Math.max(1, (openness / 100) * 5); // Standard mouth animation size
      }
      
      // Only draw if speaking to avoid artifacts when silent
      if (speaking && openness > 2) {
        // Save context state for human photo
        ctx.save();
        
        // Create a more realistic lip animation
        // For the professional photo we need to be more subtle and precise
        
        // 1. First create a clipping region for the mouth area to avoid drawing outside lips
        const mouthAreaHeight = height * 0.06; // Small area for mouth
        const mouthAreaWidth = width * 0.18;
        
        ctx.beginPath();
        ctx.ellipse(
          mouthPositionX,
          mouthPositionY, 
          mouthAreaWidth, 
          mouthAreaHeight,
          0, 0, Math.PI * 2
        );
        ctx.clip();
        
        // 2. Subtle darkening of the mouth area when speaking
        ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
        ctx.beginPath();
        ctx.ellipse(
          mouthPositionX,
          mouthPositionY, 
          mouthWidth * 0.8, 
          mouthSize * 2.5,
          0, 0, Math.PI * 2
        );
        ctx.fill();
        
        // 3. Draw the lip effect with extremely subtle animation
        // Upper lip
        const lipColor = 'rgba(160, 70, 80, 0.15)'; // Very subtle lip color
        ctx.fillStyle = lipColor;
        
        // Animate only the lower lip for a more natural effect
        // Upper lip stays mostly stationary
        ctx.beginPath();
        ctx.ellipse(
          mouthPositionX, 
          mouthPositionY - mouthSize * 0.5, 
          mouthWidth * 0.75,
          mouthSize * 0.8,
          0, Math.PI, 0, true
        );
        // Lower lip - this is what moves more
        ctx.ellipse(
          mouthPositionX, 
          mouthPositionY + mouthSize, // This changes with openness
          mouthWidth * 0.7,
          mouthSize * 1.2, // Slightly bigger to show more movement
          0, 0, Math.PI, true
        );
        ctx.closePath();
        ctx.fill();
        
        // Restore context
        ctx.restore();
      }
    } 
    else {
      // For SVG cartoon, use the original animation
      mouthPositionX = width * 0.5; // Center horizontally
      mouthPositionY = height * 0.62; // Position vertically at the mouth area
      mouthSize = Math.max(3, (openness / 100) * 18); // Larger mouth for better visibility
      mouthWidth = width * 0.12; // Appropriate width for the face
    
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
    }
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

  // Speaking indicator animation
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

  // Animated mouth with audio sync
  const AnimatedAvatar: React.FC<{speaking?: boolean, audioUrl?: string | null}> = ({ speaking = false, audioUrl = null }) => {
    // Effect to handle audio setup and analysis for lip sync
    useEffect(() => {
      // Setup audio analysis for lip sync
      if (speaking && audioUrl) {
        // Create audio context if needed
        if (!contextRef.current) {
          try {
            const newContext = new (window.AudioContext || (window as any).webkitAudioContext)();
            contextRef.current = newContext;
            
            // Create analyser if needed
            if (!analyserRef.current) {
              const newAnalyser = newContext.createAnalyser();
              newAnalyser.fftSize = 256;
              analyserRef.current = newAnalyser;
            }
          } catch (err) {
            console.error("Audio context creation error:", err);
            // Fallback to basic animation
            return useBasicAnimation();
          }
        }
        
        // Create audio element for lip sync analysis
        const audio = new Audio(audioUrl);
        audio.loop = true;
        
        try {
          // Create audio source from element
          if (contextRef.current && analyserRef.current) {
            const source = contextRef.current.createMediaElementSource(audio);
            source.connect(analyserRef.current);
            analyserRef.current.connect(contextRef.current.destination);
            
            // Play the audio
            audio.play().catch(err => {
              console.error("Audio play error:", err);
              // Fallback to basic animation
              return useBasicAnimation();
            });
            
            // Analyze audio for mouth movement
            const bufferLength = analyserRef.current.frequencyBinCount;
            const dataArray = new Uint8Array(bufferLength);
            
            // Function to analyze audio and update mouth with enhanced speech pattern detection
            const analyzeAudio = () => {
              if (!speaking) return;
              
              // Get frequency data
              analyserRef.current!.getByteFrequencyData(dataArray);
              
              // Also get time domain data for waveform analysis
              const timeData = new Uint8Array(analyserRef.current!.frequencyBinCount);
              analyserRef.current!.getByteTimeDomainData(timeData);
              
              // Calculate volume from time domain data (for speech pattern detection)
              let sumSquares = 0;
              for (let i = 0; i < timeData.length; i++) {
                const amplitude = ((timeData[i] / 128.0) - 1.0);
                sumSquares += amplitude * amplitude;
              }
              const volume = Math.sqrt(sumSquares / timeData.length) * 100;
              
              // Enhanced audio analysis with multiple features for better lip sync
              let sum = 0;
              let weightedCount = 0;
              const binCount = dataArray.length;
              
              // Define frequency bands important for speech
              
              // Low frequencies (85-255Hz) - fundamental speech frequencies (vowels)
              const lowFreqStart = Math.floor(binCount * 0.05); // ~85Hz
              const lowFreqEnd = Math.floor(binCount * 0.15);   // ~255Hz
              
              // Mid frequencies (300-2000Hz) - consonants and vowel formants (most speech content)
              const midFreqStart = Math.floor(binCount * 0.18); // ~300Hz
              const midFreqEnd = Math.floor(binCount * 0.5);    // ~2000Hz
              
              // High frequencies (2000-3500Hz) - fricatives and sibilants (s, f, th sounds)
              const highFreqStart = Math.floor(binCount * 0.5); // ~2000Hz
              const highFreqEnd = Math.floor(binCount * 0.7);   // ~3500Hz
              
              // Speech pattern strength variables for different phonetic elements
              let vowelStrength = 0;
              let consonantStrength = 0;
              let fricativeStrength = 0;
              
              // Analyze different frequency bands to detect speech elements
              
              // Vowel detection (fundamental frequencies with highest weight)
              for (let i = lowFreqStart; i < lowFreqEnd; i++) {
                vowelStrength += dataArray[i];
                sum += dataArray[i] * 3.0; // Higher weight for vowels
                weightedCount += 3.0;
              }
              vowelStrength = vowelStrength / (lowFreqEnd - lowFreqStart);
              
              // Consonant detection (mid frequencies with medium-high weight)
              for (let i = midFreqStart; i < midFreqEnd; i++) {
                consonantStrength += dataArray[i];
                sum += dataArray[i] * 2.0;
                weightedCount += 2.0;
              }
              consonantStrength = consonantStrength / (midFreqEnd - midFreqStart);
              
              // Fricative detection (high frequencies with medium weight)
              for (let i = highFreqStart; i < highFreqEnd; i++) {
                fricativeStrength += dataArray[i];
                sum += dataArray[i] * 1.2;
                weightedCount += 1.2;
              }
              fricativeStrength = fricativeStrength / (highFreqEnd - highFreqStart);
              
              // Add remaining frequencies with minimal weight
              for (let i = 0; i < lowFreqStart; i++) {
                sum += dataArray[i] * 0.2;
                weightedCount += 0.2;
              }
              for (let i = highFreqEnd; i < binCount; i++) {
                sum += dataArray[i] * 0.1;
                weightedCount += 0.1;
              }
              
              // Primary energy indicator (weighted average of all frequencies)
              const energyAverage = sum / weightedCount;
              
              // Speech pattern detection logic
              // Different phonemes need different mouth shapes:
              // - Vowels: wide open mouth (a, o)
              // - Plosives: quick opening/closing (p, b, t)
              // - Fricatives: small openings (f, s, sh)
              
              // Speech pattern detection
              // We need to track audio features across animation frames
              
              // Setup static variables for audio analysis
              // Using a closure object instead of function properties for better TypeScript compatibility
              const analysis = (() => {
                // Internal state
                let _lastVolume = 0;
                let _volumeChangeCount = 0;
                let _lastEnergy = 0;
                
                // Return an object with getters and setters
                return {
                  get lastVolume() { return _lastVolume; },
                  set lastVolume(val: number) { _lastVolume = val; },
                  
                  get volumeChangeCount() { return _volumeChangeCount; },
                  set volumeChangeCount(val: number) { _volumeChangeCount = val; },
                  
                  get lastEnergy() { return _lastEnergy; },
                  set lastEnergy(val: number) { _lastEnergy = val; }
                };
              })();
              
              // Detect significant volume changes (syllable boundaries)
              const volumeDelta = Math.abs(volume - analysis.lastVolume);
              if (volumeDelta > 8) { // Threshold for significant change
                analysis.volumeChangeCount += 1;
                
                // Reset after some time to prevent accumulation
                setTimeout(() => {
                  if (analysis.volumeChangeCount > 0) {
                    analysis.volumeChangeCount -= 1;
                  }
                }, 150);
              }
              analysis.lastVolume = volume;
              
              // Apply speech-pattern aware mouth movement
              // Calculate base openness from energy levels
              let baseOpenness = 0;
              const minThreshold = 10; // Minimum threshold to ignore background noise
              
              if (energyAverage > minThreshold) {
                // Calculate baseline openness from energy
                baseOpenness = Math.min(80, 15 + 65 * Math.pow((energyAverage - minThreshold) / (255 - minThreshold), 0.65));
                
                // Boost openness based on detected syllable changes (plosives)
                const syllableBoost = Math.min(20, analysis.volumeChangeCount * 5);
                
                // Apply phoneme-specific adjustments
                // If strong fricatives detected, reduce openness (for s, f sounds)
                if (fricativeStrength > 1.2 * vowelStrength) {
                  baseOpenness = Math.min(baseOpenness, 40);
                }
                // If strong vowels detected, ensure wider mouth
                else if (vowelStrength > 1.5 * consonantStrength) {
                  baseOpenness = Math.max(baseOpenness, 50);
                }
                
                // Final openness calculation with syllable emphasis
                let newOpenness = baseOpenness + syllableBoost;
                
                // Smooth transitions for more natural movement (avoid jerkiness)
                setMouthOpenness(prev => {
                  const damping = 0.7; // Higher = smoother but slower response
                  const calculated = prev * damping + newOpenness * (1 - damping);
                  // Draw mouth with the new value immediately
                  drawMouthOnImage(calculated);
                  return calculated;
                });
              } else {
                // Gradually close mouth during silence
                setMouthOpenness(prev => {
                  const calculated = prev * 0.85;
                  // Draw mouth with the new value immediately
                  drawMouthOnImage(calculated);
                  return calculated;
                });
              }
              
              // Store the new value for the next analysis cycle
              analysis.lastEnergy = energyAverage;
              
              // Continue analysis
              requestAnimationFrame(analyzeAudio);
            };
            
            analyzeAudio();
          }
        } catch (err) {
          console.error("Audio analysis setup error:", err);
          // Fallback to basic animation
          return useBasicAnimation();
        }
        
        // Clean up
        return () => {
          audio.pause();
          audio.src = "";
        };
      }
      
      // Fallback to basic animation
      if (speaking) {
        return useBasicAnimation();
      }
    }, [speaking, audioUrl]);
    
    return (
      <div className="relative w-full h-full">
        {/* Original image (hidden but used for reference) */}
        <img 
          ref={imageRef}
          src={photoUrl}
          alt="Interviewer base"
          className="hidden"
          onLoad={() => {
            setImageLoaded(true);
            drawMouthOnImage(mouthOpenness);
            console.log("Base image loaded for lip sync animation");
          }}
          onError={(e) => {
            console.error("Photo failed to load, using fallback");
            (e.currentTarget as HTMLImageElement).src = fallbackPhotoUrl;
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

  // Human avatar with lip sync
  if (avatarType === "human") {
    return (
      <div className={`relative overflow-hidden ${className}`}>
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
            
            {/* Enhanced audio element with better error handling and preloading */}
            {USE_GENERATED_AUDIO && audioUrl && (
              <audio 
                ref={audioRef}
                src={audioUrl}
                preload="auto"
                crossOrigin="anonymous"
                onLoadedData={() => console.log("Audio data loaded successfully:", audioUrl)}
                onError={(e) => {
                  console.error("Audio error:", e);
                  setError("Audio playback failed, falling back to video audio");
                  
                  // Since there was an error loading the audio, try using video audio instead
                  if (videoRef.current) {
                    videoRef.current.muted = false;
                  }
                }}
              />
            )}
            
            {/* Use Asian interviewer video if available, or fall back to animated avatar with lip sync */}
            {(videoUrl.includes(".mp4") || videoUrl.includes(".webm")) ? (
              <div className="relative flex justify-center w-full h-full bg-black">
                <video 
                  ref={videoRef}
                  key={videoUrl}
                  src={videoUrl}
                  className="w-full h-full object-cover object-center"
                  autoPlay={true}
                  controls={false}
                  loop
                  muted={USE_GENERATED_AUDIO ? true : !speaking}
                  playsInline
                  preload="auto"
                  onLoadStart={() => console.log("Video load started")}
                  onCanPlay={() => console.log("Video can play now:", videoUrl)}
                  onLoadedData={() => {
                    console.log("Video data loaded successfully:", videoUrl);
                    // Mark as successful load even if play fails
                    if (!interviewerVideoCache.loaded) {
                      interviewerVideoCache.loaded = true;
                      interviewerVideoCache.loading = false;
                    }
                    
                    // Try to play the video immediately when data is loaded
                    const video = videoRef.current;
                    if (video && speaking) {
                      video.play().catch(err => {
                        console.warn("Could not autoplay video on load:", err);
                        // Will try again when speaking state changes
                      });
                    }
                  }}
                  onError={(e) => {
                    console.error("Video error:", e);
                    setError(`Video playback failed: ${(e.target as any).error?.message || 'Unknown error'}`);
                    // Fall back to static image with animation
                    (e.currentTarget.parentElement as HTMLElement).dataset.fallback = "photo";
                  }}
                />
              </div>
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
                alt="Professional Interviewer"
                className="w-full h-full object-cover object-center"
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
              alt="Professional Interviewer"
              className="w-full h-full object-cover object-center"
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
      <div className={`relative overflow-hidden ${className}`}>
        <img 
          src={photoUrl} 
          alt="Professional Interviewer"
          className="w-full h-full object-cover object-center"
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
      <div className={`relative overflow-hidden ${className}`}>
        {isGenerating ? (
          <div className="w-full h-full flex items-center justify-center bg-gray-100">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <span className="ml-2 text-sm text-gray-600">Generating video...</span>
          </div>
        ) : videoUrl ? (
          <div className="relative">
            {/* Hidden audio element for OpenAI generated speech with improved reliability */}
            {USE_GENERATED_AUDIO && audioUrl && (
              <audio 
                ref={audioRef}
                src={audioUrl}
                preload="auto"
                crossOrigin="anonymous"
                onLoadedData={() => console.log("Video audio data loaded successfully:", audioUrl)}
                onError={(e) => {
                  console.error("Audio error in video mode:", e);
                  setError("Audio playback failed, falling back to video audio");
                  
                  // Since there was an error loading the audio, try using video audio instead
                  if (videoRef.current) {
                    videoRef.current.muted = false;
                  }
                }}
              />
            )}
            
            <video 
              ref={videoRef}
              key={videoUrl} /* Add key to force re-render when URL changes */
              src={videoUrl}
              className="w-full h-full object-cover object-center"
              autoPlay={true}
              controls={false} /* Hide controls in production */
              loop
              playsInline
              preload="auto"
              muted={USE_GENERATED_AUDIO ? true : !speaking} /* Always mute when using external audio */
              onLoadStart={() => console.log("Video load started (video mode)")}
              onCanPlay={() => console.log("Video can play now (video mode):", videoUrl)}
              onLoadedData={() => {
                console.log("Video data loaded successfully (video mode):", videoUrl);
                
                // Try to play the video immediately when data is loaded
                const video = videoRef.current;
                if (video && speaking) {
                  video.play().catch(err => {
                    console.warn("Could not autoplay video on load (video mode):", err);
                    // Will try again when speaking state changes
                  });
                }
              }}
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
                alt="Professional Interviewer"
                className="w-full h-full object-cover object-center"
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
            alt="Professional Interviewer"
            className="w-full h-full object-cover object-center"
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