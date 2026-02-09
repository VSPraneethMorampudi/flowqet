import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { UserHierarchyTree } from "./UserHierarchyTree";
import { UserHierarchyChart } from "./UserHierarchyChart";
import { Network, List } from "lucide-react";

interface UserHierarchyModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function UserHierarchyModal({ open, onOpenChange }: UserHierarchyModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[95vw] max-h-[90vh] p-0 bg-card">
        <DialogHeader className="px-6 pt-6 pb-4">
          <DialogTitle>User Hierarchy</DialogTitle>
          <DialogDescription>
            View and manage your organizational structure
          </DialogDescription>
        </DialogHeader>
        <Tabs defaultValue="chart" className="w-full">
          <div className="px-6 pb-4">
            <TabsList className="grid w-full max-w-md grid-cols-2">
              <TabsTrigger value="chart" className="gap-2">
                <Network className="w-4 h-4" />
                Chart View
              </TabsTrigger>
              <TabsTrigger value="tree" className="gap-2">
                <List className="w-4 h-4" />
                Management View
              </TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="chart" className="px-6 pb-6 mt-0">
            <div className="h-[70vh]">
              <UserHierarchyChart />
            </div>
          </TabsContent>
          <TabsContent value="tree" className="px-6 pb-6 mt-0">
            <div className="max-h-[70vh] overflow-y-auto">
              <UserHierarchyTree />
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

