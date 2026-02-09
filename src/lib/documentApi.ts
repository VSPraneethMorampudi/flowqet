/**
 * Document API Configuration
 * Centralized configuration for document generation backend
 */

// Backend URL - can be changed based on environment
export const DOCUMENT_API_URL = import.meta.env.VITE_DOCUMENT_API_URL || 'http://localhost:5000';

/**
 * Check if the document generation service is available
 */
export async function checkDocumentService(): Promise<boolean> {
  try {
    const response = await fetch(`${DOCUMENT_API_URL}/health`, {
      method: 'GET',
      signal: AbortSignal.timeout(2000), // 2 second timeout
    });
    return response.ok;
  } catch (error) {
    return false;
  }
}


