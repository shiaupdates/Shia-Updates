/// <reference types="google.maps" />
import { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';

export type UseAutocompleteSuggestionsReturn = {
  suggestions: google.maps.places.AutocompleteSuggestion[];
  isLoading: boolean;
  errorMessage: string | null;
  resetSession: () => void;
};

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return (
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('Quota') ||
    msg.includes('429')
  );
}

/**
 * Retrieves place autocomplete predictions using the modern Places API (New)
 * AutocompleteSuggestion.fetchAutocompleteSuggestions with proper session tokens.
 */
export function useAutocompleteSuggestions(
  inputString: string,
  enabled = true
): UseAutocompleteSuggestionsReturn {
  const placesLib = useMapsLibrary('places');
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const newestRequestIdRef = useRef(0);

  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!placesLib || !enabled) {
      setIsLoading(false);
      return;
    }

    const trimmed = inputString.trim();
    if (trimmed.length < 2) {
      newestRequestIdRef.current += 1;
      setSuggestions([]);
      setIsLoading(false);
      setErrorMessage(null);
      return;
    }

    const requestId = ++newestRequestIdRef.current;
    setIsLoading(true);
    setErrorMessage(null);

    const timer = window.setTimeout(() => {
      const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new AutocompleteSessionToken();
      }

      const request: google.maps.places.AutocompleteRequest & {
        internalUsageAttributionIds?: string[];
      } = {
        input: trimmed,
        sessionToken: sessionTokenRef.current,
        language: 'en',
        region: 'in',
        internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'],
      };

      AutocompleteSuggestion.fetchAutocompleteSuggestions(request)
        .then((res) => {
          if (requestId !== newestRequestIdRef.current) return;
          setSuggestions(res.suggestions || []);
          setIsLoading(false);
        })
        .catch((err: unknown) => {
          if (requestId !== newestRequestIdRef.current) return;
          setSuggestions([]);
          setIsLoading(false);
          if (isQuotaError(err)) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
            setErrorMessage('Location search quota reached. Please try again shortly.');
          } else {
            setErrorMessage('Unable to fetch place suggestions right now.');
          }
        });
    }, 260);

    return () => {
      window.clearTimeout(timer);
    };
  }, [placesLib, inputString, enabled]);

  const resetSession = useCallback(() => {
    newestRequestIdRef.current += 1;
    sessionTokenRef.current = null;
    setSuggestions([]);
    setIsLoading(false);
  }, []);

  return {
    suggestions,
    isLoading,
    errorMessage,
    resetSession,
  };
}
