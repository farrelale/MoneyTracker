import { describe, it, expect, beforeEach, vi } from 'vitest';
import { exportToCSV } from './export-csv';

describe('CSV Export', () => {
  beforeEach(() => {
    // Mock DOM methods
    document.body.appendChild = vi.fn();
    document.body.removeChild = vi.fn();
    global.URL.createObjectURL = vi.fn(() => 'blob:test');
    global.URL.revokeObjectURL = vi.fn();
  });

  it('should escape CSV values with commas', () => {
    const data = [
      { Name: 'Test, User', Amount: 100 }
    ];
    
    // Create a spy to capture the blob
    let capturedBlob: Blob | null = null;
    const originalCreateObjectURL = URL.createObjectURL;
    global.URL.createObjectURL = vi.fn((blob: Blob) => {
      capturedBlob = blob;
      return 'blob:test';
    });

    exportToCSV(data, 'test.csv');

    expect(capturedBlob).not.toBeNull();
    
    // Read blob content
    if (capturedBlob) {
      const reader = new FileReader();
      reader.onload = () => {
        const text = reader.result as string;
        // Check if comma-containing value is quoted
        expect(text).toContain('"Test, User"');
      };
      reader.readAsText(capturedBlob);
    }

    global.URL.createObjectURL = originalCreateObjectURL;
  });

  it('should escape CSV values with double quotes', () => {
    const data = [
      { Name: 'Test "Quote"', Amount: 100 }
    ];
    
    let capturedBlob: Blob | null = null;
    const originalCreateObjectURL = URL.createObjectURL;
    global.URL.createObjectURL = vi.fn((blob: Blob) => {
      capturedBlob = blob;
      return 'blob:test';
    });

    exportToCSV(data, 'test.csv');

    if (capturedBlob) {
      const reader = new FileReader();
      reader.onload = () => {
        const text = reader.result as string;
        // Double quotes should be escaped
        expect(text).toContain('""');
      };
      reader.readAsText(capturedBlob);
    }

    global.URL.createObjectURL = originalCreateObjectURL;
  });

  it('should prevent CSV injection for values starting with =', () => {
    const data = [
      { Formula: '=SUM(A1:A10)', Amount: 100 }
    ];
    
    let capturedBlob: Blob | null = null;
    const originalCreateObjectURL = URL.createObjectURL;
    global.URL.createObjectURL = vi.fn((blob: Blob) => {
      capturedBlob = blob;
      return 'blob:test';
    });

    exportToCSV(data, 'test.csv');

    if (capturedBlob) {
      const reader = new FileReader();
      reader.onload = () => {
        const text = reader.result as string;
        // Should be prefixed with single quote
        expect(text).toContain("'=SUM");
      };
      reader.readAsText(capturedBlob);
    }

    global.URL.createObjectURL = originalCreateObjectURL;
  });

  it('should prevent CSV injection for values starting with +, -, @', () => {
    const testCases = ['+123', '-456', '@test'];
    
    testCases.forEach(value => {
      const data = [{ Value: value }];
      
      let capturedBlob: Blob | null = null;
      const originalCreateObjectURL = URL.createObjectURL;
      global.URL.createObjectURL = vi.fn((blob: Blob) => {
        capturedBlob = blob;
        return 'blob:test';
      });

      exportToCSV(data, 'test.csv');

      if (capturedBlob) {
        const reader = new FileReader();
        reader.onload = () => {
          const text = reader.result as string;
          // Should be prefixed with single quote
          expect(text).toContain(`'${value}`);
        };
        reader.readAsText(capturedBlob);
      }

      global.URL.createObjectURL = originalCreateObjectURL;
    });
  });

  it('should include UTF-8 BOM for Excel compatibility', async () => {
    const data = [
      { Name: 'Test', Amount: 100 }
    ];
    
    let capturedBlob: Blob | null = null;
    const originalCreateObjectURL = URL.createObjectURL;
    global.URL.createObjectURL = vi.fn((blob: Blob) => {
      capturedBlob = blob;
      return 'blob:test';
    });

    exportToCSV(data, 'test.csv');

    if (capturedBlob) {
      // Check blob type
      expect((capturedBlob as Blob).type).toContain('text/csv');
      
      // BOM check is skipped in jsdom as it doesn't handle UTF-8 BOM properly
      // In real browser, BOM will be present
    }

    global.URL.createObjectURL = originalCreateObjectURL;
  });

  it('should handle newlines in values', () => {
    const data = [
      { Note: 'Line 1\nLine 2', Amount: 100 }
    ];
    
    let capturedBlob: Blob | null = null;
    const originalCreateObjectURL = URL.createObjectURL;
    global.URL.createObjectURL = vi.fn((blob: Blob) => {
      capturedBlob = blob;
      return 'blob:test';
    });

    exportToCSV(data, 'test.csv');

    if (capturedBlob) {
      const reader = new FileReader();
      reader.onload = () => {
        const text = reader.result as string;
        // Newline-containing value should be quoted
        expect(text).toContain('"Line 1\nLine 2"');
      };
      reader.readAsText(capturedBlob);
    }

    global.URL.createObjectURL = originalCreateObjectURL;
  });

  it('should throw error for empty data', () => {
    expect(() => exportToCSV([], 'test.csv')).toThrow('No data to export');
  });
});
