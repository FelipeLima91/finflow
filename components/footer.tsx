"use client";
import { Github, Linkedin, Heart, Globe } from "lucide-react";

export function Footer() {
  const links = [
    {
      href: "https://github.com/FelipeLima91/finflow",
      icon: Github,
      label: "GitHub",
    },
    {
      href: "https://felipelima91.github.io/portfolio/",
      icon: Globe,
      label: "Portfólio",
    },
    {
      href: "https://www.linkedin.com/in/felipe-lima-de-oliveira/",
      icon: Linkedin,
      label: "LinkedIn",
    },
  ];

  return (
    <footer className="w-full mt-auto border-t border-border/60 bg-background/50 py-5">
      <div className="mx-auto max-w-6xl px-3 sm:px-4 md:px-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-between">
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          Desenvolvido com{" "}
          <Heart className="h-3.5 w-3.5 text-expense fill-expense" />{" "}
          por{" "}
          <a
            href="https://felipelima91.github.io/portfolio/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-foreground hover:text-primary transition-colors"
          >
            Felipe Lima
          </a>
        </p>

        <div className="flex items-center gap-3">
          {links.map((link) => (
            <a
              key={link.label}
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              title={link.label}
            >
              <link.icon className="h-4 w-4" />
              <span className="sr-only">{link.label}</span>
            </a>
          ))}
        </div>
      </div>
    </footer>
  );
}
