import React, { useState, useEffect, useCallback } from "react";
import { InterviewerAvatar } from "./InterviewerAvatar";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

interface InterviewerProps {
  question: string;
  speaking?: boolean;
  onFinishedSpeaking?: () => void;
  className?: string;
  avatarType?: "svg" | "photo" | "video" | "human";
}

export const Interviewer: React.FC<InterviewerProps> = ({
  question,
  speaking = true,
  onFinishedSpeaking,
  className = "",
  avatarType = "human" // Default to human avatar
}) => {
  const [displayedText, setDisplayedText] = useState("");
  const [isSpeaking, setIsSpeaking] = useState(speaking);
  const [preferredAvatarType, setPreferredAvatarType] = useState<"svg" | "photo" | "video" | "human">(avatarType);
  const [useRealisticAvatar, setUseRealisticAvatar] = useState(avatarType === "human");
  const [avatarReady, setAvatarReady] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const typingSpeed = 40; // milliseconds per character (adjust for faster/slower typing)

  // Reset and handle state when the question changes
  useEffect(() => {
    // When question changes, reset display and speaking state
    setDisplayedText("");
    setAvatarReady(false); // Reset avatar ready state for the new question
    
    // Small delay to ensure components have time to update
    const timer = setTimeout(() => {
      console.log("Question changed to:", question);
    }, 100);
    
    return () => clearTimeout(timer);
  }, [question]);
  
  // Handle speaking state changes
  useEffect(() => {
    console.log("Speaking prop changed to:", speaking);
    setIsSpeaking(speaking);
  }, [speaking]);
  
  // Mark avatar ready as soon as possible
  useEffect(() => {
    if (avatarReady) {
      console.log("Avatar is ready in Interviewer component");
    }
  }, [avatarReady]);

  // Simulate typing/speaking effect - wait for avatar to be ready
  useEffect(() => {
    // Don't start typing/speaking until the avatar is ready
    if (!avatarReady) {
      return;
    }
    
    if (!speaking) {
      // Just display the entire text immediately when not speaking
      setDisplayedText(question);
      setIsSpeaking(false);
      return;
    }
    
    // If animation is already running, don't start another one
    if (isAnimating) {
      return;
    }
    
    // Don't modify speaking state from here anymore - let the avatar component control it
    // We'll still handle the text animation but the audio will control when speech is actually done
    
    // Mark that animation is starting
    setIsAnimating(true);
    
    // Reset text before starting
    let currentIndex = 0;
    setDisplayedText("");
    setIsSpeaking(true);
    
    console.log("Starting text animation for:", question);
    
    // Calculate a minimum duration for the text to fully display
    // This ensures even short questions are displayed in a reasonable time
    // but the audio will control when speech is completely done
    const minTypingDuration = 3000; // At least 3 seconds for any question text
    const calculatedDuration = Math.max(minTypingDuration, question.length * 35); 
    const adjustedTypingSpeed = Math.min(80, calculatedDuration / question.length); // Cap at 80ms per character
    
    // Log the calculated duration for debugging
    console.log(`Question length: ${question.length}, Text display duration: ${calculatedDuration}ms`);
    
    // Add small delay before starting to type
    const startDelay = setTimeout(() => {
      console.log("Starting text animation after delay");
      const typingInterval = setInterval(() => {
        if (currentIndex < question.length) {
          setDisplayedText(text => text + question[currentIndex]);
          currentIndex++;
        } else {
          clearInterval(typingInterval);
          
          // THE IMPORTANT PART:
          // We DO NOT call onFinishedSpeaking here anymore
          // Instead, let the audio completion event in InterviewerAvatar handle this
          // This ensures the text is fully displayed but we wait for audio to finish
          
          console.log("Text display complete - waiting for audio to naturally finish");
        }
      }, adjustedTypingSpeed);
      
      // Clean up the interval when component unmounts
      return () => clearInterval(typingInterval);
    }, 300);
    
    return () => {
      clearTimeout(startDelay);
      setIsAnimating(false);
    };
  }, [question, speaking, avatarReady, typingSpeed]);

  // Handle avatar type change
  const handleAvatarTypeChange = useCallback((checked: boolean) => {
    setUseRealisticAvatar(checked);
    setPreferredAvatarType(checked ? "human" : "photo");
    
    // Reset animation and text when switching avatar types for a cleaner transition
    setIsAnimating(false);
    setDisplayedText("");
    
    // Give a small delay before showing text again
    setTimeout(() => {
      setAvatarReady(true);
    }, 500);
  }, []);

  return (
    <div className={`flex flex-col items-center ${className}`}>
      <div className="relative mb-2 w-full flex justify-center">
        <InterviewerAvatar 
          speaking={isSpeaking} 
          className="w-full mb-1" // Full width for container, fixed height set in the component
          avatarType={useRealisticAvatar ? "human" : "photo"}
          question={question} // Pass the question text for lip syncing
          onFinishedSpeaking={onFinishedSpeaking} // Pass through the callback
          onReady={() => {
            // Mark avatar as ready
            setAvatarReady(true);
            // Don't call the callback here anymore - let the text animation finish naturally
          }}
        />
        
        <div className="absolute top-2 right-2 z-50 flex items-center space-x-2 bg-blue-100 p-2 rounded-md shadow-lg border-2 border-blue-300">
          <Switch 
            id="use-realistic-avatar" 
            checked={useRealisticAvatar}
            onCheckedChange={handleAvatarTypeChange}
            className="data-[state=checked]:bg-blue-500"
          />
          <Label htmlFor="use-realistic-avatar" className="text-xs font-bold text-blue-700">
            {useRealisticAvatar ? "Video" : "Image"}
          </Label>
        </div>
      </div>
      
      {avatarReady && (
        <div className="p-4 bg-blue-50 rounded-lg max-w-lg w-full relative">
          {/* Singaporean interviewer name & role */}
          <div className="font-medium text-blue-700 mb-2">Mei Lin | Career Coach</div>
          
          <div className="text-gray-800">
            {displayedText}
            {isSpeaking && <span className="inline-block w-2 h-4 bg-blue-500 ml-1 animate-pulse"></span>}
          </div>
          
          {/* Speech bubble pointer */}
          <div 
            className="absolute w-4 h-4 bg-blue-50 transform rotate-45"
            style={{ top: '-8px', left: '50%', marginLeft: '-8px' }}
          ></div>
        </div>
      )}
    </div>
  );
};