'use client'

import Loading from "@/components/Loading"
import { useRouter } from "next/navigation"
import { useEffect } from "react"

export default function LoadingPage() {
    const router = useRouter()

    useEffect(() => {
        const params = new URLSearchParams(window.location.search)
        const url = params.get('nextUrl')

        if (url) {
            const timer = setTimeout(() => {
                router.push(url)
            }, 2000)
            return () => clearTimeout(timer)
        }
    }, [router])

    return <Loading />
}
