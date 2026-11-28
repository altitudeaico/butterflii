import React from 'react'
import {createRoot} from 'react-dom/client'
import {AuthProvider} from '../../src/auth/AuthProvider'
import {PaymentDiagnostics} from '../../src/pages/PaymentDiagnostics'
import {fixture} from './auth-mock'
Object.assign(window,{fixture})
createRoot(document.getElementById('root')!).render(<AuthProvider><PaymentDiagnostics/></AuthProvider>)
