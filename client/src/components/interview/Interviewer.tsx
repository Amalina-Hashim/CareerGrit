import React, { useState, useEffect, useCallback } from "react";
import { InterviewerAvatar } from "./InterviewerAvatar";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

interface InterviewerProps {
  question: string;
  speaking?: boolean;
  onFinishedSpeaking?: () => void;
  className?: string;
  avatarType?: "svg" | "photo" | "video";
}

export const Interviewer: React.FC<InterviewerProps> = ({
  question,
  speaking = true,
  onFinishedSpeaking,
  className = "",
  avatarType = "photo"
}) => {
  const [displayedText, setDisplayedText] = useState("");
  const [isSpeaking, setIsSpeaking] = useState(speaking);
  const [preferredAvatarType, setPreferredAvatarType] = useState<"svg" | "photo" | "video">(avatarType);
  const [useGeneratedVideo, setUseGeneratedVideo] = useState(avatarType === "video");
  const typingSpeed = 40; // milliseconds per character (adjust for faster/slower typing)

  // Simulate typing/speaking effect
  useEffect(() => {
    if (!speaking) {
      setDisplayedText(question);
      setIsSpeaking(false);
      return;
    }

    let currentIndex = 0;
    setDisplayedText("");
    setIsSpeaking(true);

    const typingInterval = setInterval(() => {
      if (currentIndex < question.length) {
        setDisplayedText(prev => prev + question[currentIndex]);
        currentIndex++;
      } else {
        clearInterval(typingInterval);
        setIsSpeaking(false);
        if (onFinishedSpeaking) {
          onFinishedSpeaking();
        }
      }
    }, typingSpeed);

    return () => {
      clearInterval(typingInterval);
    };
  }, [question, speaking, onFinishedSpeaking]);

  // Handle avatar type change
  const handleAvatarTypeChange = useCallback(() => {
    setUseGeneratedVideo(prev => !prev);
    setPreferredAvatarType(prev => prev === "video" ? "photo" : "video");
  }, []);

  return (
    <div className={`flex flex-col items-center ${className}`}>
      <div className="relative mb-2 w-full flex justify-center">
        <InterviewerAvatar 
          speaking={isSpeaking} 
          className="w-32 h-32 mb-1"
          avatarType={useGeneratedVideo ? "video" : "photo"}
        />
        
        <div className="absolute bottom-0 right-0 flex items-center space-x-2 bg-white p-1 rounded-md shadow-sm">
          <Switch 
            id="use-ai-video" 
            checked={useGeneratedVideo}
            onCheckedChange={handleAvatarTypeChange}
            className="data-[state=checked]:bg-primary-500"
          />
          <Label htmlFor="use-ai-video" className="text-xs text-gray-600">AI Video</Label>
        </div>
      </div>
      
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
    </div>
  );
};