import React from "react";

interface InterviewerAvatarProps {
  speaking?: boolean;
  className?: string;
}

export const InterviewerAvatar: React.FC<InterviewerAvatarProps> = ({ 
  speaking = false,
  className = ""
}) => {
  return (
    <div className={`relative ${className}`}>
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
      
      {/* Speaking indicator */}
      {speaking && (
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
          <div className="flex items-center justify-center gap-1">
            <div className="w-1 h-3 bg-primary animate-bounce" />
            <div className="w-1 h-5 bg-primary animate-bounce" style={{ animationDelay: "0.1s" }} />
            <div className="w-1 h-3 bg-primary animate-bounce" style={{ animationDelay: "0.2s" }} />
          </div>
        </div>
      )}
    </div>
  );
};