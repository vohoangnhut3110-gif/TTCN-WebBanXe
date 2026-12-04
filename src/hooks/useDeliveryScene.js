import { useRef } from 'react'
export function useDeliveryScene() {
  const sceneRef = useRef(null)
  return { sceneRef }
}
