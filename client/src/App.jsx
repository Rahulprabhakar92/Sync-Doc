import { useState } from 'react'
import heroImg from './assets/hero.png'
import reactLogo from './assets/react.svg'
import viteLogo from './assets/vite.svg'
import './App.css'
import { useCollaborativeDoc } from './useConllaborativeDoc'

function App() {
  const [count, setCount] = useState(0)
  const {clientId,text,handleTextChange}=useCollaborativeDoc();


  return (
    <div>

      

    </div>
  )
}

export default App
