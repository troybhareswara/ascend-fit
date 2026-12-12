import React from 'react';

interface LogoApexProps {
    size?: number;
    className?: string;
    color?: string;
}

/**
 * Ascend Official Brand Mark — Concept 01: Apex Arrow
 */
export function LogoApex({ size = 28, className = '', color = '#FAFAFA' }: LogoApexProps) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 120 120"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className={className}
            aria-hidden="true"
        >
            <path d="M18 104L53.5 16H66.5L102 104H83.5L60 41.5L36.5 104H18Z" fill={color} />
            <path d="M44 88L60 63L76 88L60 79.5L44 88Z" fill={color} />
        </svg>
    );
}
