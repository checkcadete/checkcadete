import React from "react";
import { ClusterZone, DeskItem } from "@/shared/types/map";
import { Desk } from "./Desk";

interface ClusterProps {
  cluster: ClusterZone;
  currentUserLogin?: string;
  highlightedCadetLogin?: string | null;
  onSelectDesk?: (desk: DeskItem) => void;
}

export const Cluster: React.FC<ClusterProps> = ({
  cluster,
  currentUserLogin,
  highlightedCadetLogin,
  onSelectDesk,
}) => {
  return (
    <g id={`cluster-${cluster.id}`}>
      {/* Cluster Outer Boundary Card */}
      <rect
        x={cluster.x}
        y={cluster.y}
        width={cluster.width}
        height={cluster.height}
        rx="4"
        ry="4"
        className="fill-lavender/5 stroke-lavender/40 stroke-1 stroke-dasharray-2"
      />

      {/* Cluster Title Header */}
      <g transform={`translate(${cluster.x + 10}, ${cluster.y + 16})`}>
        <rect width="80" height="18" rx="2" className="fill-purple" />
        <text
          x="40"
          y="12"
          textAnchor="middle"
          className="font-heading font-black text-[10px] fill-turquoise uppercase tracking-wider"
        >
          _{cluster.name}
        </text>
      </g>

      {/* Render Desks inside this Cluster */}
      {cluster.desks.map((desk) => {
        const isMe = desk.cadetLogin === currentUserLogin;
        const isMatch = highlightedCadetLogin
          ? desk.cadetLogin?.toLowerCase() === highlightedCadetLogin.toLowerCase()
          : false;

        return (
          <Desk
            key={desk.id}
            desk={desk}
            isCurrentUser={isMe}
            isHighlighted={isMatch}
            onSelectDesk={onSelectDesk}
          />
        );
      })}
    </g>
  );
};
