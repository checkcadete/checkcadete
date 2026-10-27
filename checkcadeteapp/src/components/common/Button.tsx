import React from "react";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
  loadingText?: string;
  children: React.ReactNode;
}

export function Button({
  loading,
  loadingText = "Loading...",
  children,
  className = "",
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      disabled={loading || props.disabled}
      className={`enter-btn w-full flex items-center justify-center gap-2 bg-purple text-turquoise font-heading font-bold uppercase tracking-wide text-base py-4 rounded-md transition-colors disabled:opacity-70 ${className}`}
    >
      {loading ? (
        <>
          <span className="spinner" aria-hidden="true" />
          <span className="font-mono normal-case tracking-normal text-sm uppercase font-bold">
            {loadingText}
          </span>
        </>
      ) : (
        <>
          {children}
          <span className="enter-chevrons" aria-hidden="true">
            ›››
          </span>
        </>
      )}
    </button>
  );
}
