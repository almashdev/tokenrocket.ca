"use client"

import { motion } from "framer-motion"
import { Send } from "lucide-react"
import { EnquiryForm, type EnquiryFormProps } from "../enquiry-form"

export function ContactSection({ form, telegram, replyPromise }: { form: EnquiryFormProps; telegram: string | null; replyPromise: string }) {
  return (
    <section id="contact" className="snap-section relative flex items-center">
      <div className="w-full lg:ml-[35%] lg:w-[65%] min-h-screen flex items-center">
        <div className="w-full max-w-4xl mx-auto px-6 lg:px-12 py-20">
          <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.6 }} className="space-y-8">
            <div className="space-y-4">
              <span className="inline-block px-4 py-1.5 bg-red-600/10 border border-red-600/20 rounded-full text-red-500 text-sm font-mono">Contact</span>
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-sans font-extrabold text-white text-balance">Ready to{" "}<span className="text-red-500">Launch Properly?</span></h2>
            </div>
            <div className="grid lg:grid-cols-5 gap-6 lg:gap-12">
              <div className="lg:col-span-2 space-y-6">
                <p className="text-white/60 font-mono leading-relaxed">Let{"'"}s talk about your project. Fill out the form and we{"'"}ll get back to you {replyPromise}.</p>
                {telegram && (
                  <div className="space-y-4 pt-4">
                    <a href={telegram} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 text-white/60 hover:text-red-500 transition-colors font-mono"><Send className="w-5 h-5" aria-hidden="true" />Message us on Telegram</a>
                  </div>)}
              </div>
              <EnquiryForm {...form} />
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
