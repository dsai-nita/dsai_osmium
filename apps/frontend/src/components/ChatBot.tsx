import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { RotateCcw, Maximize2, Minimize2 } from 'lucide-react';
import { Icons } from './Icons';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Input } from './ui/input';
import { motion, AnimatePresence } from 'framer-motion';


interface Message {
  id: string;
  content: string;
  sender: 'user' | 'bot';
}

interface QuickReply {
  id: string;
  text: string;
  response: string;
}

const quickReplies: QuickReply[] = [
  {
    id: '1',
    text: 'What is DSAI?',
    response:
      'DSAI (Data Science and Artificial Intelligence) is a student club focused on exploring cutting-edge technologies in AI, machine learning, robotics, and data science. We organize workshops, build innovative projects, and foster a community of tech enthusiasts!'
  },
  {
    id: '2',
    text: 'How to join DSAI?',
    response:
      'You can join DSAI by visiting our AIspire recruitment program page and filling out the application form. We welcome students from all backgrounds who are passionate about AI and technology. Check out our Events page for upcoming recruitment drives!'
  },
  {
    id: '3',
    text: 'Upcoming events?',
    response:
      'We regularly organize workshops, seminars, hackathons, and tech talks. Visit our Events page to see upcoming events with countdown timers and registration links. You can also join our newsletter to stay updated!'
  },
  {
    id: '4',
    text: 'What projects do you work on?',
    response:
      'Our members work on diverse projects including AI chatbots, autonomous robots, predictive analytics dashboards, computer vision applications, and IoT systems. Check out our Innovations page to explore our project portfolio!'
  },
  {
    id: '5',
    text: 'Meeting schedule?',
    response:
      'We have regular meetings, workshops, and study sessions. The schedule is flexible and announced in advance through our communication channels.'
  },
  {
    id: '6',
    text: 'Why join DSAI?',
    response:
      'To get hands-on experience in Python, Machine Learning, AI tools, and Data Science basics. And build a portfolio you can showcase on your resume and LinkedIn '
  },
  {
    id: '7',
    text: 'Can I propose my own project idea?',
    response:
      'Yes, we encourage members to bring their own ideas! Our seniors will guide you and form teams if needed.'
  },
  {
    id: '8',
    text: 'mentorship for beginners?',
    response:
      'Definitely! Seniors and alumni mentor juniors through project guidance, seminars and interective sessions.'
  },
  {
    id: '9',
    text: 'benefits for collaborators and sponsors?',
    response:
      'Visibility across campus and social media, ccess to talented students, and opportunities for long-term partnerships.'
  },
  {
    id: '10',
    text: 'guidance for higher studies?',
    response:
      'Yes — seniors and alumni share their experiences with MS/PhD prep, research internships, and applications overseas .'
  },
  {
    id: '11',
    text: 'How much time I need to commit in the club?',
    response:
      'Generally 3 to 4 hours per week is expected minimum from all members . But it is flexible based on your involvement level or during any event'
  },
  {
    id: '12',
    text: 'Is there a fee to join?',
    response: 'No, there is no membership fee required to join DSAI Club.'
  },
  {
    id: '13',
    text: 'Do I need to be from CSE/AI branch?',
    response: 'No, students from all departments are welcome.'
  },
  {
    id: '14',
    text: 'What project topics do you focus on?',
    response: 'AI chatbots, recommendation systems, healthcare AI, Automation and so more'
  },
  {
    id: '15',
    text: 'Where can I get updates?',
    response: 'Follow our Instagram, LinkedIn, and join our DSAI community.'
  }
];

const CHATBOT_API_URL = (
  import.meta.env.VITE_CHATBOT_URL || 'http://localhost:8000'
).replace(/\/$/, '');

const botResponses: { [key: string]: string } = {
  greeting:
    "Hi there! I'm the DSAI Assistant. I can help you learn about our club, events, projects, and how to get involved. What would you like to know?",
  default:
    "I'm here to help you with information about DSAI! You can ask me about our club activities, upcoming events, projects, or how to join.",
  goodbye:
    'Thanks for chatting! Feel free to reach out anytime if you have more questions about DSAI.',
  projects:
    "We work on exciting projects in AI, ML, and robotics! Visit our Innovations page to see detailed project information, or ask me about specific areas like 'computer vision projects' or 'robotics projects'.",
  events:
    'We organize workshops, seminars, and hackathons regularly. Check our Events page for upcoming activities with live countdowns and registration links!',
  contact:
    'You can reach us at officialdatascienceaiclub.nita@gmail.com for collaborations. We are also active on our social media channels!'
};


function getBotResponse(userInput: string): string {
  const input = userInput.toLowerCase();
  if (input.includes('hello') || input.includes('hi')) return botResponses.greeting;
  if (input.includes('bye') || input.includes('thanks')) return botResponses.goodbye;
  if (input.includes('project') || input.includes('innovation')) return botResponses.projects;
  if (input.includes('event') || input.includes('workshop')) return botResponses.events;
  if (input.includes('contact') || input.includes('email')) return botResponses.contact;
  return botResponses.default;
}

/**
 * Renders inline markdown (**bold**, `code`, and [label](url or /route)) safely as React nodes.
 */
function renderInline(text: string, onNavigate: (path: string) => void) {
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`|\[[^\]]+\]\((?:https?:\/\/|\/)[^)]+\))/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="px-1 py-0.5 rounded bg-background/60 text-xs font-mono"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\(((?:https?:\/\/|\/)[^)]+)\)$/);
    if (linkMatch) {
      const [, label, url] = linkMatch;
      if (url.startsWith('/')) {
        return (
          <button
            key={idx}
            type="button"
            onClick={() => onNavigate(url)}
            className="underline underline-offset-2 text-accent hover:opacity-80"
          >
            {label}
          </button>
        );
      }
      return (
        <a
          key={idx}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2 hover:opacity-80"
        >
          {label}
        </a>
      );
    }
    return part;
  });
}

/**
 * Safely renders markdown blocks (headings, bullets, paragraphs) and inline formatting.
 */
function renderFormattedText(text: string, onNavigate: (path: string) => void) {
  return text.split('\n').map((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) {
      return <div key={i} className="h-1.5" />;
    }
    if (/^\|[\s:|-]+\|$/.test(trimmed)) {
      return null;
    }
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const cells = trimmed
        .slice(1, -1)
        .split('|')
        .map(c => c.trim());
      return (
        <div
          key={i}
          className="flex flex-wrap gap-x-2 gap-y-0.5 py-1 border-b border-border/50 text-xs"
        >
          {cells.map((cell, idx) => (
            <span key={idx} className={idx === 0 ? 'font-semibold' : 'text-muted-foreground'}>
              {renderInline(cell, onNavigate)}
              {idx < cells.length - 1 ? ' •' : ''}
            </span>
          ))}
        </div>
      );
    }
    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      return <hr key={i} className="my-2 border-border/60" />;
    }
    if (/^#{1,6}\s+/.test(trimmed)) {
      return (
        <div key={i} className="font-semibold mt-2 mb-0.5">
          {renderInline(trimmed.replace(/^#{1,6}\s+/, ''), onNavigate)}
        </div>
      );
    }
    if (/^[-*]\s+/.test(trimmed)) {
      const isIndented = /^\s+[-*]\s+/.test(line);
      return (
        <div key={i} className={`flex gap-1.5 ${isIndented ? 'pl-4' : 'pl-1'}`}>
          <span>{isIndented ? '◦' : '•'}</span>
          <span>{renderInline(trimmed.replace(/^[-*]\s+/, ''), onNavigate)}</span>
        </div>
      );
    }
    return <div key={i}>{renderInline(line, onNavigate)}</div>;
  });
}

export function ChatBot() {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [activeTool, setActiveTool] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen && messages.length === 0) {
      setMessages([
        {
          id: 'greeting',
          content: botResponses.greeting,
          sender: 'bot'
        }
      ]);
    }
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [isOpen]);

  const handleClearChat = () => {
    if (isTyping) return;
    setMessages([
      {
        id: 'greeting',
        content: botResponses.greeting,
        sender: 'bot'
      }
    ]);
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const sendToChatbot = async (userMessage: string, offlineFallback?: string) => {
    const history = messages
      .filter(m => m.id !== 'greeting')
      .map(m => ({
        role: m.sender === 'user' ? ('user' as const) : ('assistant' as const),
        content: m.content
      }));

    const userMsg: Message = {
      id: `${Date.now()}-user`,
      content: userMessage,
      sender: 'user'
    };
    const botMsgId = `${Date.now()}-bot`;

    setMessages(prev => [...prev, userMsg]);
    setIsTyping(true);
    setActiveTool(null);

    try {
      const response = await fetch(`${CHATBOT_API_URL}/api/chat/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMessage,
          history,
          stream: true
        })
      });

      if (!response.ok || !response.body) {
        throw new Error(`Chatbot API error: ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';
      let botMessageAdded = false;

      const appendBotChunk = (chunkText: string) => {
        accumulated += chunkText;
        if (!botMessageAdded) {
          botMessageAdded = true;
          setIsTyping(false);
          setMessages(prev => [
            ...prev,
            { id: botMsgId, content: accumulated, sender: 'bot' }
          ]);
        } else {
          setMessages(prev =>
            prev.map(m => (m.id === botMsgId ? { ...m, content: accumulated } : m))
          );
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';

        for (const rawEvent of events) {
          const lines = rawEvent.split('\n');
          let eventType = 'message';
          let dataStr = '';

          for (const line of lines) {
            if (line.startsWith('event:')) {
              eventType = line.slice(6).trim();
            } else if (line.startsWith('data:')) {
              dataStr += line.slice(5).trim();
            }
          }

          if (!dataStr || dataStr === '[DONE]') continue;

          try {
            const parsed = JSON.parse(dataStr);
            if (eventType === 'tool_start' && parsed.tool) {
              setActiveTool(parsed.tool);
            } else if (eventType === 'tool_done') {
              setActiveTool(null);
            } else if (eventType === 'message' && parsed.text) {
              appendBotChunk(parsed.text);
            }
          } catch {
            // Ignore malformed SSE chunks
          }
        }
      }

      if (!botMessageAdded) {
        setMessages(prev => [
          ...prev,
          {
            id: botMsgId,
            content: offlineFallback || getBotResponse(userMessage),
            sender: 'bot'
          }
        ]);
      }
    } catch {
      const fallback = offlineFallback || getBotResponse(userMessage);
      setMessages(prev => [
        ...prev,
        { id: botMsgId, content: fallback, sender: 'bot' }
      ]);
    } finally {
      setIsTyping(false);
      setActiveTool(null);
    }
  };

  const handleSendMessage = async () => {
    const userMessage = inputValue.trim();
    if (!userMessage || isTyping) return;
    setInputValue('');
    await sendToChatbot(userMessage);
  };

  const handleQuickReply = async (reply: QuickReply) => {
    if (isTyping) return;
    await sendToChatbot(reply.text, reply.response);
  };

  return (
    <>
      <div className="fixed bottom-6 right-6 z-50">
        <Button
          onClick={() => setIsOpen(prev => !prev)}
          aria-label={isOpen ? 'Close chat' : 'Open chat'}
          className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-accent text-accent-foreground hover:bg-accent/90 shadow-lg glow-accent group flex items-center justify-center transition-transform active:scale-95"
        >
          {isOpen ? (
            <Icons.X className="h-7 w-7 transition-transform group-hover:scale-110" />
          ) : (
            <Icons.Bot className="h-8 w-8 transition-transform group-hover:scale-110" />
          )}
        </Button>
      </div>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className={`fixed bottom-24 right-4 sm:right-6 z-50 w-[calc(100vw-2rem)] ${
              isExpanded ? 'sm:w-[540px]' : 'sm:w-[380px]'
            }`}
          >
            <Card
              className={`flex flex-col bg-card/90 backdrop-blur-xl border border-border shadow-2xl rounded-2xl transition-[height] duration-200 ${
                isExpanded ? 'h-[80vh] max-h-[720px]' : 'h-[65vh] max-h-[540px]'
              }`}
            >
              <div className="flex items-center justify-between p-4 border-b border-border">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <Icons.Bot className="h-8 w-8 text-accent" />
                    <div className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-500 rounded-full border-2 border-card" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-card-foreground">DSAI Assistant</h3>
                    <p className="text-xs text-muted-foreground">Osmium AI • Online</p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={handleClearChat}
                    disabled={isTyping || messages.length <= 1}
                    title="New chat"
                    className="h-8 w-8 rounded-full"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => setIsExpanded(prev => !prev)}
                    title={isExpanded ? 'Compact view' : 'Expand view'}
                    className="h-8 w-8 rounded-full hidden sm:inline-flex"
                  >
                    {isExpanded ? (
                      <Minimize2 className="h-4 w-4" />
                    ) : (
                      <Maximize2 className="h-4 w-4" />
                    )}
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => setIsOpen(false)}
                    title="Close"
                    className="h-8 w-8 rounded-full"
                  >
                    <Icons.X className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="flex-1 p-4 space-y-4 overflow-y-auto">
                <AnimatePresence initial={false}>
                  {messages.map(message => (
                    <motion.div
                      key={message.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.18 }}
                      className={`flex items-end gap-2 ${
                        message.sender === 'user' ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm break-words ${
                          message.sender === 'user'
                            ? 'bg-primary text-primary-foreground rounded-br-none whitespace-pre-wrap'
                            : 'bg-muted rounded-bl-none'
                        }`}
                      >
                        {message.sender === 'bot'
                          ? renderFormattedText(message.content, path => {
                              navigate(path);
                              setIsOpen(false);
                            })
                          : message.content}
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>

                {isTyping && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex justify-start"
                  >
                    <div className="bg-muted rounded-2xl rounded-bl-none px-4 py-2 flex items-center gap-2">
                      <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" />
                      <span
                        className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce"
                        style={{ animationDelay: '0.1s' }}
                      />
                      <span
                        className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce"
                        style={{ animationDelay: '0.2s' }}
                      />
                      {activeTool && (
                        <span className="text-xs text-muted-foreground ml-1">
                          Checking {activeTool.replace(/_/g, ' ')}...
                        </span>
                      )}
                    </div>
                  </motion.div>
                )}

                {!isTyping && messages.length <= 1 && (
                  <div className="pt-2 space-y-2">
                    <p className="text-xs text-muted-foreground">
                      Try asking:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {quickReplies.slice(0, 5).map(reply => (
                        <Button
                          key={reply.id}
                          variant="outline"
                          size="sm"
                          className="h-auto py-1.5 px-3 rounded-full text-xs text-left"
                          onClick={() => handleQuickReply(reply)}
                        >
                          {reply.text}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              <div className="p-4 border-t border-border">
                <form
                  onSubmit={e => {
                    e.preventDefault();
                    handleSendMessage();
                  }}
                  className="flex gap-2"
                >
                  <Input
                    ref={inputRef}
                    value={inputValue}
                    onChange={e => setInputValue(e.target.value)}
                    placeholder="Ask a question..."
                    className="flex-1 text-sm bg-muted border-border"
                    disabled={isTyping}
                  />
                  <Button
                    type="submit"
                    size="icon"
                    disabled={!inputValue.trim() || isTyping}
                  >
                    <Icons.Send className="h-4 w-4" />
                  </Button>
                </form>
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}