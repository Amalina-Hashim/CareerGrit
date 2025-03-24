import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  PlusCircle,
  Edit,
  Trash2,
  MoreHorizontal,
  CheckCircle,
  ClipboardList,
  Eye,
  ChevronRight,
  Pencil,
  Plus,
  Save
} from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";

interface Question {
  id: number;
  text: string;
  type: "radio" | "checkbox";
  options: {
    id: number;
    text: string;
    value: string | number;
  }[];
}

interface Assessment {
  id: number;
  title: string;
  description: string;
  questions: Question[];
  enabled: boolean;
}

export default function AssessmentManagement() {
  const { toast } = useToast();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [selectedAssessment, setSelectedAssessment] = useState<Assessment | null>(null);
  const [newAssessment, setNewAssessment] = useState<Partial<Assessment>>({
    title: "",
    description: "",
    questions: [],
    enabled: true
  });
  const [activeQuestion, setActiveQuestion] = useState<Partial<Question> | null>(null);
  const [editingQuestionIndex, setEditingQuestionIndex] = useState<number | null>(null);

  // Fetch assessments
  const { data: assessments, isLoading: assessmentsLoading } = useQuery({
    queryKey: ["/api/assessments"],
  });

  // Create assessment mutation
  const createAssessment = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/assessments", data);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/assessments"] });
      toast({
        title: "Assessment Created",
        description: "The assessment has been created successfully.",
        variant: "default",
      });
      setIsCreateOpen(false);
      resetNewAssessment();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to create assessment. Please try again.",
        variant: "destructive",
      });
    }
  });

  // Update assessment mutation
  const updateAssessment = useMutation({
    mutationFn: async (data: any) => {
      const { id, ...updateData } = data;
      const res = await apiRequest("PUT", `/api/assessments/${id}`, updateData);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/assessments"] });
      toast({
        title: "Assessment Updated",
        description: "The assessment has been updated successfully.",
        variant: "default",
      });
      setIsEditOpen(false);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to update assessment. Please try again.",
        variant: "destructive",
      });
    }
  });

  // Delete assessment mutation
  const deleteAssessment = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("DELETE", `/api/assessments/${id}`, undefined);
      return res.ok;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/assessments"] });
      toast({
        title: "Assessment Deleted",
        description: "The assessment has been deleted successfully.",
        variant: "default",
      });
      setIsDeleteOpen(false);
      setSelectedAssessment(null);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to delete assessment. Please try again.",
        variant: "destructive",
      });
    }
  });

  // Toggle assessment enabled/disabled
  const toggleAssessmentStatus = useMutation({
    mutationFn: async ({ id, enabled }: { id: number; enabled: boolean }) => {
      const res = await apiRequest("PUT", `/api/assessments/${id}`, { enabled });
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/assessments"] });
      toast({
        title: "Status Updated",
        description: "Assessment status has been updated successfully.",
        variant: "default",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to update assessment status. Please try again.",
        variant: "destructive",
      });
    }
  });

  // Reset new assessment form
  const resetNewAssessment = () => {
    setNewAssessment({
      title: "",
      description: "",
      questions: [],
      enabled: true
    });
    setActiveQuestion(null);
    setEditingQuestionIndex(null);
  };

  // Handle creating new assessment
  const handleCreateAssessment = () => {
    if (!newAssessment.title || !newAssessment.description || !(newAssessment.questions?.length)) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields and add at least one question.",
        variant: "destructive",
      });
      return;
    }

    createAssessment.mutate(newAssessment);
  };

  // Handle updating assessment
  const handleUpdateAssessment = () => {
    if (!selectedAssessment) return;
    
    updateAssessment.mutate(selectedAssessment);
  };

  // Handle deleting assessment
  const handleDeleteAssessment = () => {
    if (!selectedAssessment) return;
    
    deleteAssessment.mutate(selectedAssessment.id);
  };

  // Add a new question to the assessment
  const handleAddQuestion = () => {
    if (!activeQuestion?.text || !activeQuestion?.type || !activeQuestion?.options?.length) {
      toast({
        title: "Invalid Question",
        description: "Please ensure the question has text, type, and at least one option.",
        variant: "destructive",
      });
      return;
    }

    const questions = [...(newAssessment.questions || [])];
    
    if (editingQuestionIndex !== null) {
      // Update existing question
      questions[editingQuestionIndex] = {
        ...activeQuestion,
        id: questions[editingQuestionIndex].id
      } as Question;
    } else {
      // Add new question
      questions.push({
        ...activeQuestion,
        id: questions.length + 1
      } as Question);
    }

    setNewAssessment({ ...newAssessment, questions });
    setActiveQuestion(null);
    setEditingQuestionIndex(null);
  };

  // Remove a question from the assessment
  const handleRemoveQuestion = (index: number) => {
    const questions = [...(newAssessment.questions || [])];
    questions.splice(index, 1);
    
    // Reassign IDs
    const updatedQuestions = questions.map((q, idx) => ({
      ...q,
      id: idx + 1
    }));
    
    setNewAssessment({ ...newAssessment, questions: updatedQuestions });
  };

  // Handle adding an option to the current question
  const handleAddOption = () => {
    if (!activeQuestion) return;
    
    const options = [...(activeQuestion.options || [])];
    options.push({
      id: options.length + 1,
      text: "",
      value: activeQuestion.type === "radio" ? options.length + 1 : `option_${options.length + 1}`
    });
    
    setActiveQuestion({ ...activeQuestion, options });
  };

  // Handle removing an option from the current question
  const handleRemoveOption = (index: number) => {
    if (!activeQuestion) return;
    
    const options = [...(activeQuestion.options || [])];
    options.splice(index, 1);
    
    // Reassign IDs
    const updatedOptions = options.map((opt, idx) => ({
      ...opt,
      id: idx + 1,
      value: activeQuestion.type === "radio" ? idx + 1 : `option_${idx + 1}`
    }));
    
    setActiveQuestion({ ...activeQuestion, options: updatedOptions });
  };

  // Handle option text change
  const handleOptionTextChange = (index: number, text: string) => {
    if (!activeQuestion) return;
    
    const options = [...(activeQuestion.options || [])];
    options[index] = { ...options[index], text };
    
    setActiveQuestion({ ...activeQuestion, options });
  };

  // Initialize new question form
  const initNewQuestion = () => {
    setActiveQuestion({
      text: "",
      type: "radio",
      options: [
        { id: 1, text: "", value: 1 },
        { id: 2, text: "", value: 2 }
      ]
    });
    setEditingQuestionIndex(null);
  };

  // Edit existing question
  const handleEditQuestion = (question: Question, index: number) => {
    setActiveQuestion(question);
    setEditingQuestionIndex(index);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <h1 className="text-2xl font-bold text-[#4A4A4A]">Assessment Management</h1>
        <div className="mt-4 md:mt-0">
          <Button 
            className="bg-[#4A90E2] hover:bg-opacity-90"
            onClick={() => {
              resetNewAssessment();
              setIsCreateOpen(true);
            }}
          >
            <PlusCircle className="mr-2 h-4 w-4" />
            Create Assessment
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-6">
          {assessmentsLoading ? (
            <div className="animate-pulse space-y-4">
              <div className="h-12 bg-gray-200 rounded"></div>
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-24 bg-gray-200 rounded"></div>
              ))}
            </div>
          ) : assessments && assessments.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Assessment Name</TableHead>
                    <TableHead>Questions</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {assessments.map((assessment: Assessment) => (
                    <TableRow key={assessment.id}>
                      <TableCell>
                        <div>
                          <div className="font-medium">{assessment.title}</div>
                          <div className="text-sm text-gray-500 truncate max-w-md">
                            {assessment.description}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="bg-blue-50 text-blue-700">
                          {assessment.questions.length} Questions
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center space-x-2">
                          <Switch
                            checked={assessment.enabled}
                            onCheckedChange={(checked) => 
                              toggleAssessmentStatus.mutate({ id: assessment.id, enabled: checked })
                            }
                          />
                          <span className={assessment.enabled ? "text-green-600" : "text-gray-500"}>
                            {assessment.enabled ? "Enabled" : "Disabled"}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0">
                              <span className="sr-only">Open menu</span>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Actions</DropdownMenuLabel>
                            <DropdownMenuItem 
                              className="cursor-pointer"
                              onClick={() => {
                                setSelectedAssessment(assessment);
                                setIsViewOpen(true);
                              }}
                            >
                              <Eye className="mr-2 h-4 w-4" />
                              <span>View Assessment</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem 
                              className="cursor-pointer"
                              onClick={() => {
                                setSelectedAssessment(assessment);
                                setIsEditOpen(true);
                              }}
                            >
                              <Edit className="mr-2 h-4 w-4" />
                              <span>Edit Assessment</span>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem 
                              className="cursor-pointer text-red-600 focus:text-red-600"
                              onClick={() => {
                                setSelectedAssessment(assessment);
                                setIsDeleteOpen(true);
                              }}
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              <span>Delete Assessment</span>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-12 bg-gray-50 rounded-md">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-gray-100 mb-4">
                <ClipboardList className="h-6 w-6 text-gray-400" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-1">No Assessments Found</h3>
              <p className="text-gray-500 max-w-sm mx-auto mb-4">
                Create your first assessment to help evaluate users' career readiness.
              </p>
              <Button 
                onClick={() => {
                  resetNewAssessment();
                  setIsCreateOpen(true);
                }}
                className="bg-[#4A90E2] hover:bg-opacity-90"
              >
                <PlusCircle className="mr-2 h-4 w-4" />
                Create Assessment
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Assessment Dialog */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create New Assessment</DialogTitle>
          </DialogHeader>
          
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="title">Assessment Title</Label>
              <Input
                id="title"
                value={newAssessment.title}
                onChange={(e) => setNewAssessment({ ...newAssessment, title: e.target.value })}
                placeholder="e.g., Career Readiness Assessment"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={newAssessment.description}
                onChange={(e) => setNewAssessment({ ...newAssessment, description: e.target.value })}
                placeholder="Explain the purpose of this assessment..."
              />
            </div>
            
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Questions</Label>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={initNewQuestion}
                  className="text-[#4A90E2]"
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Add Question
                </Button>
              </div>
              
              {activeQuestion ? (
                <Card className="p-4 border-blue-200 bg-blue-50">
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="question-text">Question Text</Label>
                      <Textarea
                        id="question-text"
                        value={activeQuestion.text}
                        onChange={(e) => setActiveQuestion({ ...activeQuestion, text: e.target.value })}
                        placeholder="Enter your question here..."
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="question-type">Question Type</Label>
                      <Select
                        value={activeQuestion.type}
                        onValueChange={(value: "radio" | "checkbox") => {
                          // Convert option values if type changes
                          const updatedOptions = activeQuestion.options?.map((opt, idx) => ({
                            ...opt,
                            value: value === "radio" ? idx + 1 : `option_${idx + 1}`
                          }));
                          
                          setActiveQuestion({ 
                            ...activeQuestion, 
                            type: value,
                            options: updatedOptions
                          });
                        }}
                      >
                        <SelectTrigger id="question-type">
                          <SelectValue placeholder="Select question type" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="radio">Single Choice (Radio)</SelectItem>
                          <SelectItem value="checkbox">Multiple Choice (Checkbox)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label>Answer Options</Label>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          onClick={handleAddOption}
                          className="text-[#4A90E2]"
                        >
                          <Plus className="h-3 w-3 mr-1" />
                          Add Option
                        </Button>
                      </div>
                      
                      <div className="space-y-2 mt-2">
                        {activeQuestion.options?.map((option, idx) => (
                          <div key={idx} className="flex items-center space-x-2">
                            <div className="flex-grow">
                              <Input
                                value={option.text}
                                onChange={(e) => handleOptionTextChange(idx, e.target.value)}
                                placeholder={`Option ${idx + 1}`}
                              />
                            </div>
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              onClick={() => handleRemoveOption(idx)}
                              className="text-red-500 hover:text-red-700 hover:bg-red-50"
                              disabled={activeQuestion.options?.length <= 2}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    </div>
                    
                    <div className="flex justify-end space-x-2 mt-4">
                      <Button
                        variant="outline"
                        onClick={() => setActiveQuestion(null)}
                      >
                        Cancel
                      </Button>
                      <Button
                        onClick={handleAddQuestion}
                        className="bg-[#4A90E2] hover:bg-opacity-90"
                      >
                        <Save className="mr-2 h-4 w-4" />
                        {editingQuestionIndex !== null ? 'Update' : 'Add'} Question
                      </Button>
                    </div>
                  </div>
                </Card>
              ) : null}
              
              {newAssessment.questions && newAssessment.questions.length > 0 ? (
                <div className="space-y-2 mt-4">
                  <h3 className="text-sm font-medium text-gray-500">Added Questions</h3>
                  <div className="border rounded-md divide-y">
                    {newAssessment.questions.map((question, idx) => (
                      <div key={idx} className="p-3 flex justify-between items-start hover:bg-gray-50">
                        <div>
                          <h4 className="font-medium text-[#4A4A4A]">{question.text}</h4>
                          <div className="flex items-center mt-1">
                            <Badge className="mr-2 text-xs" variant="outline">
                              {question.type === "radio" ? "Single Choice" : "Multiple Choice"}
                            </Badge>
                            <span className="text-xs text-gray-500">{question.options.length} options</span>
                          </div>
                        </div>
                        <div className="flex space-x-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEditQuestion(question, idx)}
                            className="text-[#4A90E2]"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleRemoveQuestion(idx)}
                            className="text-red-500"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
            
            <div className="flex items-center space-x-2">
              <Switch
                id="assessment-enabled"
                checked={newAssessment.enabled}
                onCheckedChange={(checked) => setNewAssessment({ ...newAssessment, enabled: checked })}
              />
              <Label htmlFor="assessment-enabled">Enable Assessment</Label>
            </div>
          </div>
          
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                resetNewAssessment();
                setIsCreateOpen(false);
              }}
            >
              Cancel
            </Button>
            <Button 
              className="bg-[#4A90E2] hover:bg-opacity-90"
              onClick={handleCreateAssessment}
              disabled={createAssessment.isPending}
            >
              {createAssessment.isPending ? (
                <>
                  <span className="animate-spin mr-2 h-4 w-4 border-b-2 border-white rounded-full"></span>
                  Creating...
                </>
              ) : (
                'Create Assessment'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Assessment Dialog */}
      <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
        <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>View Assessment</DialogTitle>
          </DialogHeader>
          
          {selectedAssessment && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-semibold text-[#4A4A4A]">{selectedAssessment.title}</h2>
                <p className="text-gray-600 mt-2">{selectedAssessment.description}</p>
                
                <div className="mt-4 flex space-x-2">
                  <Badge variant="outline" className="bg-blue-50 text-blue-700">
                    {selectedAssessment.questions.length} Questions
                  </Badge>
                  <Badge variant={selectedAssessment.enabled ? "success" : "outline"} className={selectedAssessment.enabled ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}>
                    {selectedAssessment.enabled ? "Enabled" : "Disabled"}
                  </Badge>
                </div>
              </div>
              
              <div className="space-y-4">
                <h3 className="text-lg font-medium text-[#4A4A4A]">Questions</h3>
                
                <Accordion type="single" collapsible className="border rounded-md divide-y">
                  {selectedAssessment.questions.map((question, idx) => (
                    <AccordionItem key={idx} value={`question-${idx}`}>
                      <AccordionTrigger className="px-4 py-3 hover:bg-gray-50">
                        <div className="flex items-center text-left">
                          <span className="font-medium mr-2">Question {idx + 1}:</span>
                          <span className="text-gray-700">{question.text}</span>
                        </div>
                      </AccordionTrigger>
                      <AccordionContent className="px-4 pb-4">
                        <div className="mt-2">
                          <Badge variant="outline" className="mb-3">
                            {question.type === "radio" ? "Single Choice" : "Multiple Choice"}
                          </Badge>
                          
                          {question.type === "radio" ? (
                            <RadioGroup>
                              {question.options.map((option, optIdx) => (
                                <div key={optIdx} className="flex items-center space-x-2 py-1">
                                  <RadioGroupItem value={option.value.toString()} id={`q${idx}-opt${optIdx}`} />
                                  <Label htmlFor={`q${idx}-opt${optIdx}`}>{option.text}</Label>
                                </div>
                              ))}
                            </RadioGroup>
                          ) : (
                            <div className="space-y-2">
                              {question.options.map((option, optIdx) => (
                                <div key={optIdx} className="flex items-center space-x-2">
                                  <Checkbox id={`q${idx}-opt${optIdx}`} />
                                  <Label htmlFor={`q${idx}-opt${optIdx}`}>{option.text}</Label>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </div>
            </div>
          )}
          
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setIsViewOpen(false);
                setSelectedAssessment(null);
              }}
            >
              Close
            </Button>
            <Button 
              className="bg-[#4A90E2] hover:bg-opacity-90"
              onClick={() => {
                setIsViewOpen(false);
                setIsEditOpen(true);
              }}
            >
              <Edit className="mr-2 h-4 w-4" />
              Edit Assessment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Assessment Dialog */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Assessment</DialogTitle>
          </DialogHeader>
          
          {selectedAssessment && (
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="edit-title">Assessment Title</Label>
                <Input
                  id="edit-title"
                  value={selectedAssessment.title}
                  onChange={(e) => setSelectedAssessment({ ...selectedAssessment, title: e.target.value })}
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="edit-description">Description</Label>
                <Textarea
                  id="edit-description"
                  value={selectedAssessment.description}
                  onChange={(e) => setSelectedAssessment({ ...selectedAssessment, description: e.target.value })}
                />
              </div>
              
              <div className="flex items-center space-x-2">
                <Switch
                  id="edit-assessment-enabled"
                  checked={selectedAssessment.enabled}
                  onCheckedChange={(checked) => setSelectedAssessment({ ...selectedAssessment, enabled: checked })}
                />
                <Label htmlFor="edit-assessment-enabled">Enable Assessment</Label>
              </div>
              
              {/* For simplicity, questions editing is limited in the edit mode */}
              <div className="space-y-2">
                <Label>Questions ({selectedAssessment.questions.length})</Label>
                <p className="text-sm text-gray-500">
                  To make extensive changes to questions, please create a new assessment.
                </p>
              </div>
            </div>
          )}
          
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setIsEditOpen(false);
                setSelectedAssessment(null);
              }}
            >
              Cancel
            </Button>
            <Button 
              className="bg-[#4A90E2] hover:bg-opacity-90"
              onClick={handleUpdateAssessment}
              disabled={updateAssessment.isPending}
            >
              {updateAssessment.isPending ? (
                <>
                  <span className="animate-spin mr-2 h-4 w-4 border-b-2 border-white rounded-full"></span>
                  Updating...
                </>
              ) : (
                'Save Changes'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Assessment Confirmation Dialog */}
      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Confirm Deletion</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-gray-600">
              Are you sure you want to delete the assessment <strong>{selectedAssessment?.title}</strong>? This action cannot be undone.
            </p>
          </div>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setIsDeleteOpen(false);
                setSelectedAssessment(null);
              }}
            >
              Cancel
            </Button>
            <Button 
              variant="destructive"
              onClick={handleDeleteAssessment}
              disabled={deleteAssessment.isPending}
            >
              {deleteAssessment.isPending ? (
                <>
                  <span className="animate-spin mr-2 h-4 w-4 border-b-2 border-white rounded-full"></span>
                  Deleting...
                </>
              ) : (
                'Delete Assessment'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
