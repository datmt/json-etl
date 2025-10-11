import React, { useState, useCallback, useEffect, useRef } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Copy, Play, Plus, Trash2, ChevronUp, ChevronDown, ToggleLeft, ToggleRight, Code, Check } from 'lucide-react';
import { setTheme } from '@/helpers/theme_helpers';
import CodeEditor from '@/components/ui/code-editor';

interface TransformationStep {
  id: string;
  type: 'map' | 'filter' | 'aggregate';
  name: string;
  code: string;
  enabled: boolean;
  func?: any;
}

const DEFAULT_SAMPLE_DATA = `[
  {"id": 1, "name": "John", "age": 25, "department": "Engineering", "salary": 75000},
  {"id": 2, "name": "Jane", "age": 30, "department": "Marketing", "salary": 65000},
  {"id": 3, "name": "Bob", "age": 35, "department": "Engineering", "salary": 85000},
  {"id": 4, "name": "Alice", "age": 28, "department": "Sales", "salary": 60000},
  {"id": 5, "name": "Charlie", "age": 32, "department": "Engineering", "salary": 90000}
]`;

const DEFAULT_STEP_FUNCTIONS = {
  map: (item: any) => ({ ...item, age: item.age + 1 }),
  filter: (item: any) => item.age > 30,
  aggregate: (acc: any[]) => acc.reduce((sum, item) => sum + item.salary, 0)
};

const getDefaultCodeForType = (type: 'map' | 'filter' | 'aggregate') => {
  switch (type) {
    case 'map':
      return 'item => ({ ...item, age: item.age + 1 })';
    case 'filter':
      return 'item => item.age > 30';
    case 'aggregate':
      return 'acc => acc.reduce((sum, item) => sum + item.salary, 0)';
    default:
      return 'item => item';
  }
};

function ETLPage() {
  const [inputJson, setInputJson] = useState(DEFAULT_SAMPLE_DATA);
  const [outputJson, setOutputJson] = useState('');
  const [steps, setSteps] = useState<TransformationStep[]>([
    {
      id: '1',
      type: 'filter',
      name: 'Filter adults',
      code: 'item => item.age > 30',
      enabled: true,
      func: DEFAULT_STEP_FUNCTIONS.filter
    }
  ]);
  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const [copiedState, setCopiedState] = useState<{ [key: string]: boolean }>({});
  const timeoutRef = useRef<NodeJS.Timeout>();

  // Force light mode on component mount
  useEffect(() => {
    setTheme('light');
  }, []);

  const prettifyJson = useCallback((jsonString: string) => {
    try {
      const parsed = JSON.parse(jsonString);
      return JSON.stringify(parsed, null, 2);
    } catch {
      return jsonString;
    }
  }, []);

  const copyToClipboard = useCallback(async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);

      // Show copied feedback
      setCopiedState(prev => ({ ...prev, [key]: true }));

      // Reset after 2 seconds
      setTimeout(() => {
        setCopiedState(prev => ({ ...prev, [key]: false }));
      }, 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  }, []);

  const addStep = useCallback(() => {
    const newStep: TransformationStep = {
      id: Date.now().toString(),
      type: 'map',
      name: `New ${steps.length + 1}`,
      code: 'item => ({ ...item })',
      enabled: true,
      func: DEFAULT_STEP_FUNCTIONS.map
    };
    setSteps(prev => [...prev, newStep]);
  }, [steps.length]);

  const removeStep = useCallback((id: string) => {
    setSteps(prev => prev.filter(step => step.id !== id));
  }, []);

  const toggleStep = useCallback((id: string) => {
    setSteps(prev => prev.map(step =>
      step.id === id ? { ...step, enabled: !step.enabled } : step
    ));
  }, []);

  const moveStep = useCallback((id: string, direction: 'up' | 'down') => {
    setSteps(prev => {
      const index = prev.findIndex(step => step.id === id);
      if (index === -1) return prev;

      const newIndex = direction === 'up' ? index - 1 : index + 1;
      if (newIndex < 0 || newIndex >= prev.length) return prev;

      const newSteps = [...prev];
      [newSteps[index], newSteps[newIndex]] = [newSteps[newIndex], newSteps[index]];
      return newSteps;
    });
  }, []);

  const updateStep = useCallback((id: string, updates: Partial<TransformationStep>) => {
    setSteps(prev => prev.map(step => {
      if (step.id === id) {
        const updatedStep = { ...step, ...updates };
        // Clear compiled function when code changes to trigger recompilation
        if ('code' in updates) {
          updatedStep.func = undefined;
        }
        return updatedStep;
      }
      return step;
    }));
  }, []);

  const applyMapper = useCallback((mapper: any, original: any): any => {
    if (typeof mapper === "function") {
      return mapper(original);
    }

    if (Array.isArray(mapper)) {
      return mapper.map((item) => applyMapper(item, original));
    }

    if (typeof mapper === "object" && mapper !== null) {
      const result: Record<string, unknown> = {};
      for (const key in mapper) {
        try {
          result[key] = applyMapper(mapper[key], original);
        } catch (e) {
          result[key] = `__ERROR__: ${(e as Error).message}`;
        }
      }
      return result;
    }

    return mapper;
  }, []);

  const createSafeFunction = useCallback((code: string, type: 'map' | 'filter' | 'aggregate'): any => {
    // Parse simple arrow functions without using eval/new Function
    try {
      const trimmedCode = code.trim();

      // Safe predefined functions - no eval/new Function usage
      const safeFunctions: Record<string, any> = {
        // Map functions
        'item => item': (item: any) => item,
        'item => ({ ...item })': (item: any) => ({ ...item }),
        'item => ({ ...item, age: item.age + 1 })': (item: any) => ({ ...item, age: item.age + 1 }),
        'item => ({ ...item, salary: item.salary * 1.1 })': (item: any) => ({ ...item, salary: item.salary * 1.1 }),
        'item => ({ name: item.name, age: item.age })': (item: any) => ({ name: item.name, age: item.age }),
        'item => item.name': (item: any) => item.name,
        'item => item.age': (item: any) => item.age,
        'item => item.salary': (item: any) => item.salary,

        // Filter functions
        'item => item.age > 30': (item: any) => item.age > 30,
        'item => item.age >= 30': (item: any) => item.age >= 30,
        'item => item.department === "Engineering"': (item: any) => item.department === "Engineering",
        'item => item.salary > 70000': (item: any) => item.salary > 70000,
        'item => item.name.includes("a")': (item: any) => item.name.includes("a"),
        'item => item.id % 2 === 0': (item: any) => item.id % 2 === 0,

        // Aggregate functions
        'acc => acc.length': (acc: any[]) => acc.length,
        'acc => acc.reduce((sum, item) => sum + item.salary, 0)': (acc: any[]) => acc.reduce((sum, item) => sum + item.salary, 0),
        'acc => acc.reduce((sum, item) => sum + item.age, 0)': (acc: any[]) => acc.reduce((sum, item) => sum + item.age, 0),
        'acc => acc.map(item => item.name)': (acc: any[]) => acc.map(item => item.name),
        'acc => Math.max(...acc.map(item => item.salary))': (acc: any[]) => Math.max(...acc.map(item => item.salary)),
        'acc => Math.min(...acc.map(item => item.salary))': (acc: any[]) => Math.min(...acc.map(item => item.salary)),
        'acc => acc.reduce((max, item) => item.salary > max ? item.salary : max, 0)': (acc: any[]) => acc.reduce((max, item) => item.salary > max ? item.salary : max, 0),
      };

      if (safeFunctions[trimmedCode]) {
        return safeFunctions[trimmedCode];
      }

      // Try to parse simple patterns
      if (type === 'map') {
        // Simple field extraction patterns
        const fieldMatch = trimmedCode.match(/^item\s*=>\s*item\.(\w+)$/);
        if (fieldMatch) {
          const field = fieldMatch[1];
          return (item: any) => item[field];
        }

        // Simple spread with modification
        const spreadMatch = trimmedCode.match(/^item\s*=>\s*\(\{\s*\.\.\.item,\s*(\w+):\s*(.+)\s*\}\)$/);
        if (spreadMatch) {
          const field = spreadMatch[1];
          const value = spreadMatch[2];
          if (value === 'item.age + 1') {
            return (item: any) => ({ ...item, [field]: item.age + 1 });
          }
        }
      }

      if (type === 'filter') {
        // Simple comparison patterns
        const comparisonMatch = trimmedCode.match(/^item\s*=>\s*item\.(\w+)\s*([><=!]+)\s*(.+)$/);
        if (comparisonMatch) {
          const field = comparisonMatch[1];
          const operator = comparisonMatch[2];
          const value = comparisonMatch[3];

          // Parse numeric values
          const numValue = parseFloat(value);
          if (!isNaN(numValue)) {
            switch (operator) {
              case '>': return (item: any) => item[field] > numValue;
              case '>=': return (item: any) => item[field] >= numValue;
              case '<': return (item: any) => item[field] < numValue;
              case '<=': return (item: any) => item[field] <= numValue;
              case '===': return (item: any) => item[field] === numValue;
            }
          }

          // Parse string values
          const strValue = value.replace(/^["']|["']$/g, '');
          if (operator === '===') {
            return (item: any) => item[field] === strValue;
          }
        }
      }

      if (type === 'aggregate') {
        // Length pattern
        if (trimmedCode === 'acc => acc.length') {
          return (acc: any[]) => acc.length;
        }

        // Simple map pattern
        const mapMatch = trimmedCode.match(/^acc\s*=>\s*acc\.map\(item\s*=>\s*item\.(\w+)\)$/);
        if (mapMatch) {
          const field = mapMatch[1];
          return (acc: any[]) => acc.map(item => item[field]);
        }
      }

      throw new Error('Function not supported. Use one of the predefined function templates or simpler patterns.');
    } catch (error) {
      throw new Error(`Function creation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }, []);

  const compileStep = useCallback((step: TransformationStep): TransformationStep => {
    try {
      const func = createSafeFunction(step.code, step.type);
      if (typeof func !== 'function') {
        throw new Error('Code must return a function');
      }
      return { ...step, func };
    } catch (error) {
      throw new Error(`Compilation error in "${step.name}": ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }, [createSafeFunction]);

  const runTransformation = useCallback(() => {
    try {
      setErrors({});
      let data = JSON.parse(inputJson);

      // Compile all steps first
      const compiledSteps = steps.map(step => {
        if (!step.enabled || step.func) return step;
        try {
          return compileStep(step);
        } catch (error) {
          setErrors(prev => ({
            ...prev,
            [step.id]: error instanceof Error ? error.message : 'Unknown error'
          }));
          return step;
        }
      });

      // Execute pipeline stages in order
      for (const step of compiledSteps) {
        if (!step.enabled) continue;
        if (!step.func) continue; // Skip steps with compilation errors

        try {
          switch (step.type) {
            case 'map':
              if (!Array.isArray(data)) {
                throw new Error('Map operation requires an array');
              }
              data = data.map((item: any, index: number) => {
                try {
                  return applyMapper(step.func, item);
                } catch (e) {
                  return {
                    __error: `Error at ${step.name}, index ${index}: ${(e as Error).message}`,
                    original: item,
                  } as any;
                }
              });
              break;

            case 'filter':
              if (!Array.isArray(data)) {
                throw new Error('Filter operation requires an array');
              }
              data = data.filter((item: any, index: number) => {
                try {
                  return step.func(item, index, data);
                } catch (e) {
                  console.error(`${step.name} error at index ${index}:`, e);
                  return false;
                }
              });
              break;

            case 'aggregate':
              if (!Array.isArray(data)) {
                throw new Error('Aggregate operation requires an array');
              }
              data = step.func(data);
              break;

            default:
              throw new Error(`Unknown step type: ${step.type}`);
          }
        } catch (error) {
          setErrors(prev => ({
            ...prev,
            [step.id]: error instanceof Error ? error.message : 'Unknown error'
          }));
          return;
        }
      }

      setOutputJson(JSON.stringify(data, null, 2));
    } catch (error) {
      setErrors({
        general: error instanceof Error ? error.message : 'Invalid JSON input'
      });
    }
  }, [inputJson, steps, compileStep, applyMapper]);

  const debouncedRunTransformation = useCallback(() => {
    // Clear any existing timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Set a new timeout to run the transformation after 500ms
    timeoutRef.current = setTimeout(() => {
      runTransformation();
    }, 500);
  }, [runTransformation]);

  // Auto-run transformation when input or steps change
  useEffect(() => {
    debouncedRunTransformation();

    // Cleanup timeout on unmount
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [inputJson, steps, debouncedRunTransformation]);

  return (
    <div className="container mx-auto p-6 h-screen flex flex-col">
      <div className="flex items-center gap-2 mb-6">
        <Code className="h-6 w-6" />
        <h1 className="text-2xl font-bold">JSON ETL Transformer</h1>
      </div>

      <div className="flex-1 flex flex-col gap-6 min-h-0 overflow-hidden">
        {/* Input and Output Side by Side */}
        <div className="flex gap-6 flex-1 min-h-0 h-1/2">
          {/* Input Section */}
          <Card className="flex-1 flex flex-col">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Code className="h-4 w-4" />
                  Input JSON
                </CardTitle>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setInputJson(prettifyJson(inputJson))}
                  >
                    Prettify
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => copyToClipboard(inputJson, 'input')}
                    className={copiedState['input'] ? 'bg-green-50 border-green-200 text-green-700' : ''}
                  >
                    {copiedState['input'] ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col min-h-0">
              <div className="flex-1 min-h-0">
                <CodeEditor
                  value={inputJson}
                  onChange={setInputJson}
                  language="json"
                  placeholder="Enter your JSON data here..."
                  className="h-full"
                />
              </div>
              {errors.general && (
                <p className="text-sm text-destructive mt-2">{errors.general}</p>
              )}
            </CardContent>
          </Card>

          {/* Output Section */}
          <Card className="flex-1 flex flex-col">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Code className="h-4 w-4" />
                  Output JSON
                </CardTitle>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setOutputJson(prettifyJson(outputJson))}
                    disabled={!outputJson}
                  >
                    Prettify
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => copyToClipboard(outputJson, 'output')}
                    disabled={!outputJson}
                    className={copiedState['output'] ? 'bg-green-50 border-green-200 text-green-700' : ''}
                  >
                    {copiedState['output'] ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col min-h-0">
              <div className="flex-1 min-h-0">
                <CodeEditor
                  value={outputJson}
                  onChange={() => {}} // Read-only
                  language="json"
                  placeholder="Transformed JSON will appear here..."
                  readOnly={true}
                  className="h-full"
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Transformation Steps */}
        <Card className="flex-1 flex flex-col min-h-0 h-1/2">
          <CardHeader className="flex-shrink-0">
            <div className="flex items-center justify-between">
              <CardTitle>Transformation Steps</CardTitle>
              <Button onClick={addStep} size="sm">
                <Plus className="h-4 w-4 mr-2" />
                Add Step
              </Button>
            </div>
          </CardHeader>
          <CardContent className="flex-1 overflow-y-auto min-h-0">
            <div className="space-y-4">
              {steps.map((step, index) => (
                <div key={step.id} className="border rounded-lg p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleStep(step.id)}
                        className="p-2"
                      >
                        {step.enabled ? (
                          <ToggleRight className="h-5 w-5 text-green-600" />
                        ) : (
                          <ToggleLeft className="h-5 w-5 text-gray-400" />
                        )}
                      </Button>
                      <Badge variant={step.enabled ? "default" : "secondary"}>
                        {step.type}
                      </Badge>
                      <input
                        type="text"
                        value={step.name}
                        onChange={(e) => updateStep(step.id, { name: e.target.value })}
                        className="font-medium bg-transparent border-none outline-none min-w-[100px]"
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => moveStep(step.id, 'up')}
                        disabled={index === 0}
                        className="p-2"
                      >
                        <ChevronUp className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => moveStep(step.id, 'down')}
                        disabled={index === steps.length - 1}
                        className="p-2"
                      >
                        <ChevronDown className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeStep(step.id)}
                        className="p-2 text-destructive hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <Select
                      value={step.type}
                      onValueChange={(value: 'map' | 'filter' | 'aggregate') => {
                        updateStep(step.id, {
                          type: value,
                          code: getDefaultCodeForType(value),
                          func: DEFAULT_STEP_FUNCTIONS[value]
                        });
                      }}
                    >
                      <SelectTrigger className="w-32">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="map">Map</SelectItem>
                        <SelectItem value="filter">Filter</SelectItem>
                        <SelectItem value="aggregate">Aggregate</SelectItem>
                      </SelectContent>
                    </Select>
                    <div className="flex-1 min-h-[60px]">
                      <CodeEditor
                        value={step.code}
                        onChange={(value) => updateStep(step.id, { code: value })}
                        language="javascript"
                        placeholder="Enter arrow function..."
                        readOnly={!step.enabled}
                        className="h-full"
                      />
                    </div>
                  </div>

                  {errors[step.id] && (
                    <p className="text-sm text-destructive">{errors[step.id]}</p>
                  )}
                </div>
              ))}

              {steps.length === 0 && (
                <div className="text-center py-8 text-muted-foreground">
                  <p>No transformation steps yet. Click "Add Step" to get started.</p>
                  <div className="mt-4 text-sm">
                    <p className="font-medium mb-2">Available function templates:</p>
                    <div className="space-y-1">
                      <p><code className="bg-muted px-1 rounded">item =&gt; item.age &gt; 30</code> (filter)</p>
                      <p><code className="bg-muted px-1 rounded">item =&gt; ({`{...item, age: item.age + 1}`})</code> (map)</p>
                      <p><code className="bg-muted px-1 rounded">acc =&gt; acc.reduce((sum, item) =&gt; sum + item.salary, 0)</code> (aggregate)</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export const Route = createFileRoute('/elt')({
  component: ETLPage,
});

export default ETLPage;