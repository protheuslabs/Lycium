import React from "react";
import { Bug, Command, FileCode2, Folder, FolderDown, History, Search, Square } from "lucide-react";

export const CODE_STUDIO_ACTIVITY_ITEMS = [
  { type: "explorer", label: "Files", icon: <Folder size={15} /> },
  { type: "search", label: "Search", icon: <Search size={15} /> },
  { type: "dependencies", label: "Packages", icon: <FolderDown size={15} /> },
  { type: "history", label: "History", icon: <History size={15} /> },
  { type: "git", label: "Git", icon: <FileCode2 size={15} /> },
  { type: "tests", label: "Tests", icon: <Bug size={15} /> },
  { type: "step-debugger", label: "JS Debugger", icon: <Bug size={15} /> },
  { type: "python", label: "Python", icon: <Command size={15} /> },
  { type: "terminal", label: "Terminal", icon: <Square size={15} /> },
];
