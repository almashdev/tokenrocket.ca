"use client"

import { motion } from "framer-motion"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useState } from "react"
import { Globe, Twitter, Phone, MessageCircle } from "lucide-react"

export function ContactSection() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    projectName: "",
    projectStage: "",
    budget: "",
    timeline: "",
    message: ""
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    // Handle form submission
    console.log("Form submitted:", formData)
  }

  return (
    <section id="contact" className="snap-section relative flex items-center">
      <div className="w-full lg:ml-[35%] lg:w-[65%] min-h-screen flex items-center">
        <div className="w-full max-w-4xl mx-auto px-6 lg:px-12 py-20">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="space-y-8"
          >
            {/* Header */}
            <div className="space-y-4">
              <span className="inline-block px-4 py-1.5 bg-red-600/10 border border-red-600/20 rounded-full text-red-500 text-sm font-mono">
                Contact
              </span>
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-sans font-extrabold text-white text-balance">
                Ready to{" "}
                <span className="text-red-500">Launch Properly?</span>
              </h2>
            </div>

            <div className="grid lg:grid-cols-5 gap-6 lg:gap-12">
              {/* Left: Contact Info */}
              <div className="lg:col-span-2 space-y-6">
                <p className="text-white/60 font-mono leading-relaxed">
                  Let{"'"}s talk about your project. Fill out the form and we{"'"}ll 
                  get back to you within 24 hours.
                </p>

                <div className="space-y-4 pt-4">
                  <a
                    href="https://tokenrocket.ca"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 text-white/60 hover:text-red-500 transition-colors font-mono"
                  >
                    <Globe className="w-5 h-5" />
                    tokenrocket.ca
                  </a>
                  <a
                    href="https://x.com/tokenrocket"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 text-white/60 hover:text-red-500 transition-colors font-mono"
                  >
                    <Twitter className="w-5 h-5" />
                    @tokenrocket
                  </a>
                  <a
                    href="tel:+16475753377"
                    className="flex items-center gap-3 text-white/60 hover:text-red-500 transition-colors font-mono"
                  >
                    <Phone className="w-5 h-5" />
                    +1 (647) 575-3377
                  </a>
                  <a
                    href="https://wa.me/16475753377"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 text-white/60 hover:text-red-500 transition-colors font-mono"
                  >
                    <MessageCircle className="w-5 h-5" />
                    WhatsApp
                  </a>
                </div>
              </div>

              {/* Right: Form */}
              <form onSubmit={handleSubmit} className="lg:col-span-3 space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="name" className="text-white/80 font-mono text-sm">Name</Label>
                    <Input
                      id="name"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="bg-white/5 border-white/10 text-white placeholder:text-white/30 font-mono h-11"
                      placeholder="Your name"
                      required
                      aria-required="true"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email" className="text-white/80 font-mono text-sm">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="bg-white/5 border-white/10 text-white placeholder:text-white/30 font-mono h-11"
                      placeholder="you@project.xyz"
                      required
                      aria-required="true"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="projectName" className="text-white/80 font-mono text-sm">Project Name</Label>
                  <Input
                    id="projectName"
                    value={formData.projectName}
                    onChange={(e) => setFormData({ ...formData, projectName: e.target.value })}
                    className="bg-white/5 border-white/10 text-white placeholder:text-white/30 font-mono h-11"
                    placeholder="Your project name"
                    required
                    aria-required="true"
                  />
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="projectStage" className="text-white/80 font-mono text-sm">Project Stage</Label>
                    <select
                      id="projectStage"
                      value={formData.projectStage}
                      onChange={(e) => setFormData({ ...formData, projectStage: e.target.value })}
                      className="w-full h-11 px-3 rounded-md bg-white/5 border border-white/10 text-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
                      required
                      aria-required="true"
                    >
                      <option value="" className="bg-gray-900">Select stage</option>
                      <option value="idea" className="bg-gray-900">Idea</option>
                      <option value="pre-launch" className="bg-gray-900">Pre-launch</option>
                      <option value="live" className="bg-gray-900">Live</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="budget" className="text-white/80 font-mono text-sm">Budget Range</Label>
                    <select
                      id="budget"
                      value={formData.budget}
                      onChange={(e) => setFormData({ ...formData, budget: e.target.value })}
                      className="w-full h-11 px-3 rounded-md bg-white/5 border border-white/10 text-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
                      required
                      aria-required="true"
                    >
                      <option value="" className="bg-gray-900">Select budget</option>
                      <option value="10k-25k" className="bg-gray-900">$10k - $25k</option>
                      <option value="25k-50k" className="bg-gray-900">$25k - $50k</option>
                      <option value="50k-100k" className="bg-gray-900">$50k - $100k</option>
                      <option value="100k+" className="bg-gray-900">$100k+</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="timeline" className="text-white/80 font-mono text-sm">Timeline</Label>
                  <Input
                    id="timeline"
                    value={formData.timeline}
                    onChange={(e) => setFormData({ ...formData, timeline: e.target.value })}
                    className="bg-white/5 border-white/10 text-white placeholder:text-white/30 font-mono h-11"
                    placeholder="When do you need to launch?"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="message" className="text-white/80 font-mono text-sm">Message</Label>
                  <textarea
                    id="message"
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    rows={4}
                    className="w-full px-3 py-2 rounded-md bg-white/5 border border-white/10 text-white placeholder:text-white/30 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-red-600 resize-none"
                    placeholder="Tell us about your project..."
                  />
                </div>

                <Button
                  type="submit"
                  size="lg"
                  className="w-full bg-gradient-to-r from-red-600 to-red-500 hover:from-red-700 hover:to-red-600 text-white font-sans font-semibold py-4 text-base sm:py-6 sm:text-lg shadow-lg shadow-red-600/25"
                >
                  Start a Project &rarr;
                </Button>
              </form>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
