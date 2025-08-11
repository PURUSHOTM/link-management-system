'use client'
// @ts-ignore
import { useState, useEffect, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Edit, Trash2, Plus, ExternalLink, Globe, Shield, Users, Link, Loader2, AlertCircle, Search, Truck } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { toast } from 'sonner'

import { initializeApp } from 'firebase/app'
import { 
  getFirestore, collection, addDoc, updateDoc, deleteDoc, doc, getDocs, 
  query, where, onSnapshot, serverTimestamp
} from 'firebase/firestore'

const firebaseConfig = {
  apiKey: "AIzaSyDBdnXk9qMW4SXDjvu79yiYVWxN_CaFU6Y",
  authDomain: "link-management-system-593e8.firebaseapp.com",
  projectId: "link-management-system-593e8",
  storageBucket: "link-management-system-593e8.firebasestorage.app",
  messagingSenderId: "444474693811",
  appId: "1:444474693811:web:307b16d5de28c9ad7f38c6",
  measurementId: "G-BMR0EZ1BMZ"
}

const app = initializeApp(firebaseConfig)
const db = getFirestore(app)

const categories = [
  { key: 'index', label: 'Index', icon: Globe, color: 'from-blue-500 to-blue-600' },
  { key: 'screening', label: 'Screening', icon: Shield, color: 'from-emerald-500 to-emerald-600' },
  { key: 'social media', label: 'Social Media', icon: Users, color: 'from-purple-500 to-purple-600' },
  { key: 'delivery', label: 'Delivery', icon: Truck, color: 'from-orange-500 to-orange-600' }
]

export default function LinkManager() {
  const [activeCategory, setActiveCategory] = useState('index')
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [deletingItem, setDeletingItem] = useState(null)
  const [formData, setFormData] = useState({ title: '', url: '' })
  const [categoryData, setCategoryData] = useState({})
  const [searchTerm, setSearchTerm] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)


  const activeConfig = categories.find(cat => cat.key === activeCategory)
  const ActiveIcon = activeConfig?.icon || Globe

  // Initialize category data
  useEffect(() => {
    setCategoryData(categories.reduce((acc, cat) => ({ ...acc, [cat.key]: [] }), {}))
  }, [])

  // Real-time listeners with error handling
  useEffect(() => {
    const unsubscribes = []
    let retryCount = 0

    const setupListeners = () => {
      categories.forEach(category => {
        const q = query(collection(db, 'links'), where('category', '==', category.key))
        
        const unsubscribe = onSnapshot(q, {
          next: (snapshot) => {
            const links = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))
              .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
            
            setCategoryData(prev => ({ ...prev, [category.key]: links }))
            setError(null)
            retryCount = 0
          },
          error: (err) => {
            console.error('Firestore error:', err)
            const errorMap = {
              'permission-denied': 'Access denied. Check Firestore security rules.',
              'unavailable': 'Service temporarily unavailable. Retrying...'
            }
            
            const errorMsg = errorMap[err.code] || `Connection error: ${err.message}`
            setError(errorMsg)
            
            if (err.code === 'unavailable' && retryCount < 3) {
              retryCount++
              setTimeout(setupListeners, Math.pow(2, retryCount) * 1000)
            }
          }
        })
        
        unsubscribes.push(unsubscribe)
      })
    }

    setupListeners()
    setLoading(false)

    return () => unsubscribes.forEach(unsub => unsub?.())
  }, [])

  const handleSave = useCallback(async () => {
    if (!formData.title || !formData.url) return

    try {
      setSaving(true)
      
      if (editingItem) {
        await updateDoc(doc(db, 'links', editingItem.id), {
          ...formData,
          updatedAt: serverTimestamp()
        })
        toast.success('Link updated successfully!')
      } else {
        await addDoc(collection(db, 'links'), {
          ...formData,
          category: activeCategory,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        })
        toast.success('Link added successfully!')
      }
      
      setFormData({ title: '', url: '' })
      setEditingItem(null)
      setIsAddDialogOpen(false)
      setError(null)
    } catch (err) {
      toast.error(`Failed to ${editingItem ? 'update' : 'add'} link`)
      setError(`Failed to ${editingItem ? 'update' : 'add'} link`)
    } finally {
      setSaving(false)
    }
  }, [formData, editingItem, activeCategory])

  const handleEdit = (item) => {
    setEditingItem(item)
    setFormData({ title: item.title, url: item.url })
    setIsAddDialogOpen(true)
  }

  const handleDelete = async () => {
    if (!deletingItem) return
    
    try {
      setSaving(true)
      await deleteDoc(doc(db, 'links', deletingItem.id))
      toast.success('Link deleted successfully!')
      setDeletingItem(null)
      setError(null)
    } catch (err) {
      toast.error('Failed to delete link')
      setError('Failed to delete link')
    } finally {
      setSaving(false)
    }
  }

  const formatUrl = (url) => {
    if (!url) return ''
    // If URL doesn't start with http:// or https://, add https://
    if (!url.match(/^https?:\/\//)) {
      return `https://${url}`
    }
    return url
  }

  const handleLinkClick = (url) => {
    const formattedUrl = formatUrl(url)
    console.log('Opening URL:', formattedUrl) // Debug log
    window.open(formattedUrl, '_blank')
  }

  const filteredLinks = categoryData[activeCategory]?.filter(item =>
    item.title.toLowerCase().includes(searchTerm.toLowerCase())
  ) || []

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 flex items-center justify-center">
        <div className="text-center space-y-4">
          <Loader2 className="w-12 h-12 animate-spin text-blue-500 mx-auto" />
          <div>
            <h2 className="text-xl font-semibold text-slate-700">Loading Links</h2>
            <p className="text-slate-500">Syncing with Firebase</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      <div className="container mx-auto px-4 py-6 max-w-7xl">
        {/* Header */}
        <header className="text-center mb-8">
          <h1 className="text-3xl md:text-4xl font-bold text-slate-800 mb-2">
            Link Management System
          </h1>
          <p className="text-slate-600 mb-4">Organize and manage your links efficiently</p>
          <div className="flex items-center justify-center gap-2">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
            <span className="text-sm text-slate-500">Live sync enabled</span>
          </div>
        </header>

        {/* Error Alert */}
        {error && (
          <Alert className="mb-6 border-red-200 bg-red-50">
            <AlertCircle className="h-4 w-4 text-red-600" />
            <AlertDescription className="text-red-700 flex items-center justify-between">
              <span>{error}</span>
              <Button variant="link" className="p-0 text-red-600 cursor-pointer" onClick={() => window.location.reload()}>
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        )}

        {/* Main Card */}
        <Card className="shadow-2xl border-0 bg-white/90 backdrop-blur-lg">
          <CardHeader className="pb-4">
            {/* Category Navigation */}
            <nav className="flex justify-center mb-6">
              <div className="flex bg-slate-100 p-1 rounded-2xl shadow-inner">
                {categories.map((category) => {
                  const Icon = category.icon
                  const isActive = activeCategory === category.key
                  return (
                    <button
                      key={category.key}
                      onClick={() => setActiveCategory(category.key)}
                      className={`flex items-center gap-2 px-4 md:px-6 py-3 rounded-xl font-medium transition-all duration-300 cursor-pointer ${
                        isActive
                          ? `bg-gradient-to-r ${category.color} text-white shadow-lg scale-105`
                          : 'text-slate-600 hover:text-slate-800 hover:bg-white/70'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span className="text-sm hidden sm:inline">{category.label}</span>
                    </button>
                  )
                })}
              </div>
            </nav>

            {/* Category Header & Controls */}
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className={`p-3 rounded-2xl bg-gradient-to-r ${activeConfig?.color} text-white shadow-lg`}>
                  <ActiveIcon className="w-6 h-6" />
                </div>
                <div>
                  <CardTitle className="text-xl md:text-2xl font-bold text-slate-800 capitalize">
                    {activeCategory}
                  </CardTitle>
                  <p className="text-slate-500 text-sm">
                    {filteredLinks.length} of {categoryData[activeCategory]?.length || 0} links
                  </p>
                </div>
              </div>
              
              <div className="flex gap-3 w-full md:w-auto">
                {/* Search */}
                <div className="relative flex-1 md:w-64">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <Input
                    placeholder="Search by title..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 h-11 bg-white/80 backdrop-blur-sm"
                  />
                </div>
                

                
                {/* Add Button */}
                <Dialog open={isAddDialogOpen} onOpenChange={(open) => {
                  setIsAddDialogOpen(open)
                  if (!open) {
                    setEditingItem(null)
                    setFormData({ title: '', url: '' })
                  }
                }}>
                  <DialogTrigger asChild>
                    <Button className={`bg-gradient-to-r ${activeConfig?.color} hover:opacity-90 shadow-lg text-white border-0 px-4 md:px-6 h-11 cursor-pointer`}>
                      <Plus className="w-4 h-4 mr-2" />
                      <span className="hidden sm:inline">Add Link</span>
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-md mx-4">
                    <DialogHeader>
                      <DialogTitle className="flex items-center gap-2">
                        <Link className="w-5 h-5" />
                        {editingItem ? 'Edit' : 'Add'} Link
                      </DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 pt-2">
                      <div>
                        <Label className="text-sm font-medium">Title</Label>
                        <Input
                          value={formData.title}
                          onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                          placeholder="Enter title..."
                          className="mt-1"
                          disabled={saving}
                        />
                      </div>
                      <div>
                        <Label className="text-sm font-medium">URL</Label>
                        <Input
                          value={formData.url}
                          onChange={(e) => setFormData(prev => ({ ...prev, url: e.target.value }))}
                          placeholder="https://example.com"
                          className="mt-1"
                          disabled={saving}
                        />
                      </div>
                      <Button 
                        onClick={handleSave}
                        className={`w-full bg-gradient-to-r ${activeConfig?.color} hover:opacity-90 cursor-pointer`}
                        disabled={!formData.title || !formData.url || saving}
                      >
                        {saving ? (
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        ) : (
                          <Plus className="w-4 h-4 mr-2" />
                        )}
                        {saving ? 'Saving...' : (editingItem ? 'Update' : 'Create')}
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </div>
          </CardHeader>
          
          <CardContent className="px-4 md:px-6 pb-6">
            {/* Links Display */}
            {filteredLinks.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredLinks.map((item, index) => (
                  <Card key={item.id} className="group hover:shadow-lg transition-all duration-300 border hover:border-slate-300 bg-gradient-to-r from-white to-slate-50 cursor-pointer" onClick={() => handleLinkClick(item.url)}>
                    <CardContent className="p-4">
                      <div className="flex items-center gap-4">
                        <div className="flex-shrink-0 w-10 h-10 bg-gradient-to-br from-slate-100 to-slate-200 rounded-xl flex items-center justify-center">
                          <span className="text-sm font-bold text-slate-600">
                            {String(index + 1).padStart(2, '0')}
                          </span>
                        </div>
                        
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-semibold text-slate-800 truncate">{item.title}</h3>
                            {/* <Badge variant="secondary" className="text-xs">
                              {activeCategory}
                            </Badge> */}
                            <ExternalLink className="w-4 h-4 text-slate-400 group-hover:text-blue-500 transition-colors" />
                          </div>
                          {/* URL is hidden from UI but link remains clickable */}
                        </div>
                        
                        <div className="flex gap-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100 transition-opacity" onClick={(e) => e.stopPropagation()}>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleEdit(item)
                            }}
                            className="hover:bg-blue-50 hover:text-blue-600 cursor-pointer"
                            disabled={saving}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation()
                              setDeletingItem(item)
                            }}
                            className="hover:bg-red-50 hover:text-red-600 cursor-pointer"
                            disabled={saving}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="text-center py-16">
                <div className={`w-20 h-20 bg-gradient-to-br ${activeConfig?.color} rounded-full flex items-center justify-center mx-auto mb-4 text-white`}>
                  <ActiveIcon className="w-10 h-10" />
                </div>
                <h3 className="text-lg font-semibold text-slate-600 mb-2">
                  {searchTerm ? 'No matching links' : 'No links yet'}
                </h3>
                <p className="text-slate-500 mb-6">
                  {searchTerm 
                    ? 'Try adjusting your search terms' 
                    : `Add your first ${activeCategory} link to get started`
                  }
                </p>
                {!searchTerm && (
                  <Button 
                    onClick={() => setIsAddDialogOpen(true)}
                    className={`bg-gradient-to-r ${activeConfig?.color} hover:opacity-90 text-white cursor-pointer`}
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Add First Link
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Delete Confirmation Dialog */}
        <Dialog open={!!deletingItem} onOpenChange={(open) => !open && setDeletingItem(null)}>
          <DialogContent className="sm:max-w-md mx-4">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-red-600">
                <AlertCircle className="w-5 h-5" />
                Confirm Deletion
              </DialogTitle>
            </DialogHeader>
            {deletingItem && (
              <div className="space-y-4 pt-2">
                <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                  <p className="text-sm text-red-800 mb-2">
                    Are you sure you want to delete this link? This action cannot be undone.
                  </p>
                  <div className="bg-white rounded p-3 border">
                    <p className="font-medium text-slate-800 mb-1">{deletingItem.title}</p>
                    <p className="text-sm text-slate-500">Link will be removed</p>
                  </div>
                </div>
                
                <div className="flex gap-3">
                  <Button 
                    variant="outline"
                    onClick={() => setDeletingItem(null)}
                    className="flex-1 cursor-pointer"
                    disabled={saving}
                  >
                    Cancel
                  </Button>
                  <Button 
                    onClick={handleDelete}
                    className="flex-1 bg-red-600 hover:bg-red-700 text-white cursor-pointer"
                    disabled={saving}
                  >
                    {saving ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4 mr-2" />
                    )}
                    {saving ? 'Deleting...' : 'Delete'}
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}