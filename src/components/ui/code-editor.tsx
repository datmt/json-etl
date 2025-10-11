import React from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { json } from '@codemirror/lang-json';
import { javascript } from '@codemirror/lang-javascript';
import { basicSetup } from 'codemirror';

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  language: 'json' | 'javascript';
  placeholder?: string;
  readOnly?: boolean;
  className?: string;
}

const CodeEditor: React.FC<CodeEditorProps> = ({
  value,
  onChange,
  language,
  placeholder,
  readOnly = false,
  className = '',
}) => {
  const getLanguageExtension = () => {
    switch (language) {
      case 'json':
        return json();
      case 'javascript':
        return javascript({ jsx: false, typescript: false });
      default:
        return [];
    }
  };

  return (
    <div className={`border rounded-md overflow-hidden ${className}`}>
      <CodeMirror
        value={value}
        height="100%"
        theme="light"
        extensions={[
          basicSetup,
          getLanguageExtension(),
        ]}
        onChange={(val) => onChange(val)}
        placeholder={placeholder}
        editable={!readOnly}
        style={{
          fontSize: '14px',
          fontFamily: 'ui-monospace, SFMono-Regular, "SF Mono", Consolas, "Liberation Mono", Menlo, monospace',
        }}
      />
    </div>
  );
};

export default CodeEditor;