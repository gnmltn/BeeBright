import { useEffect, useState, useRef } from "react";
import { Loader2, MessageCircle, BookOpen, Send } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { aiService } from "@/services/api";

export type RecommendationItem = {
  subjectId: string;
  subjectName: string;
  reason: string;
  materials: { type: string; description: string }[];
};

type AITabProps = {
  /** Optional title override */
  title?: string;
  /** Optional description override */
  description?: string;
};

export function AITab({ title = "AI Assistant", description }: AITabProps) {
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([]);
  const [recLoading, setRecLoading] = useState(true);
  const [recMessage, setRecMessage] = useState<string | null>(null);
  const [role, setRole] = useState<"student" | "tutor" | null>(null);

  const [messages, setMessages] = useState<{ role: "user" | "assistant"; text: string }[]>([
    { role: "assistant", text: "Hi! I'm the Bee Bright assistant. Ask about schedules, enrollment, materials, or tutoring—I'll keep it short and relevant." },
  ]);
  const [input, setInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    aiService
      .getRecommendations()
      .then((res) => {
        if (res.data?.success) {
          setRecommendations(res.data.recommendations || []);
          setRecMessage(res.data.message || null);
          setRole(res.data.role || null);
        }
      })
      .catch(() => {
        setRecommendations([]);
        setRecMessage("Could not load recommendations.");
      })
      .finally(() => setRecLoading(false));
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = () => {
    const text = input.trim();
    if (!text || chatLoading) return;
    setInput("");
    setMessages((prev) => [...prev, { role: "user", text }]);
    setChatLoading(true);
    aiService
      .chat(text)
      .then((res) => {
        if (res.data?.success && res.data.reply) {
          setMessages((prev) => [...prev, { role: "assistant", text: res.data.reply }]);
        } else {
          setMessages((prev) => [...prev, { role: "assistant", text: "I couldn't process that. Try asking about schedule, materials, or enrollment." }]);
        }
      })
      .catch(() => {
        setMessages((prev) => [...prev, { role: "assistant", text: "Something went wrong. Please try again." }]);
      })
      .finally(() => setChatLoading(false));
  };

  const recDescription = description ?? (role === "student"
    ? "Recommended learning materials and slides for your subjects. Use these if you're struggling or want extra practice."
    : role === "tutor"
      ? "Recommend these materials to students who need extra support or are struggling."
      : "Get personalized recommendations and ask questions about Bee Bright.");

  return (
    <div className="space-y-6">
      {/* Recommendations */}
      <Card className="border-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <BookOpen className="h-5 w-5 text-primary" />
            Recommendations
          </CardTitle>
          <CardDescription>{recDescription}</CardDescription>
        </CardHeader>
        <CardContent>
          {recLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : recommendations.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">{recMessage ?? "No recommendations yet. Enroll in subjects (student) or you'll see suggestions here once you have data."}</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-1 md:grid-cols-2">
              {recommendations.map((rec) => (
                <Card key={rec.subjectId} className="bg-muted/30 border-border">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">{rec.subjectName}</CardTitle>
                    <CardDescription className="text-xs">{rec.reason}</CardDescription>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <ul className="space-y-2 text-sm">
                      {rec.materials.map((m, i) => (
                        <li key={i} className="flex flex-col gap-0.5">
                          <span className="font-medium text-foreground">{m.type}</span>
                          <span className="text-muted-foreground text-xs">{m.description}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Chat */}
      <Card className="border-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <MessageCircle className="h-5 w-5 text-primary" />
            Chat
          </CardTitle>
          <CardDescription>Ask about your schedule, enrollment, materials, or tutoring. Answers are direct and related to Bee Bright.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="h-[280px] w-full px-4">
            <div className="space-y-3 py-2">
              {messages.map((m, i) => (
                <div
                  key={i}
                  className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${
                      m.role === "user"
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-foreground"
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))}
              {chatLoading && (
                <div className="flex justify-start">
                  <div className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" /> Thinking...
                  </div>
                </div>
              )}
              <div ref={scrollRef} />
            </div>
          </ScrollArea>
          <div className="flex gap-2 p-4 border-t border-border">
            <Input
              placeholder="Ask about schedule, materials, enrollment..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSend()}
              className="flex-1"
              disabled={chatLoading}
            />
            <Button onClick={handleSend} disabled={chatLoading || !input.trim()} size="icon" className="shrink-0">
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
