import Image from "next/image"

export function Footer() {
  return (
    <footer className="relative z-20 border-t border-red-600/20 bg-[#020408]">
      {/* Glow line */}
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-red-600/50 to-transparent" />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          {/* Logo */}
          <Image 
            src="/images/logo-tr-205.png" 
            alt="TokenRocket" 
            width={140} 
            height={36}
            className="h-8 w-auto brightness-0 invert"
          />
          
          {/* Copyright */}
          <p className="text-sm text-white/50 font-mono">
            &copy; {new Date().getFullYear()} TokenRocket. All rights reserved.
          </p>
          
          {/* Domain */}
          <a 
            href="https://tokenrocket.ca" 
            target="_blank" 
            rel="noopener noreferrer"
            className="text-sm text-white/50 hover:text-red-500 transition-colors font-mono"
          >
            tokenrocket.ca
          </a>
        </div>
      </div>
    </footer>
  )
}
