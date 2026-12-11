import type { Metadata } from "next";
import { CtaBand } from "@/components/landing/CtaBand";
import { Features } from "@/components/landing/Features";
import { Footer } from "@/components/landing/Footer";
import { Hero } from "@/components/landing/Hero";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { Navbar } from "@/components/landing/Navbar";
import { ScorePreview } from "@/components/landing/ScorePreview";
import { Trust } from "@/components/landing/Trust";

export const metadata: Metadata = {
  title: "NEXORA AI | Website Intelligence & Growth Studio",
  description:
    "Understand your website with measured PageSpeed, SEO, accessibility, and best-practices insights.",
};

export default function Home() {
  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <ScorePreview />
        <Features />
        <HowItWorks />
        <Trust />
        <CtaBand />
      </main>
      <Footer />
    </>
  );
}
