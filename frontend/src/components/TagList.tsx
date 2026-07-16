import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import { Plus, X, Palette } from 'lucide-react';
import type { Tag } from '../types';
import { tagsAPI } from '../api';

interface TagListProps {
  tags: Tag[];
  onTagsChange: (tags: Tag[]) => void;
}

const TagList: React.FC<TagListProps> = ({ tags, onTagsChange }) => {
  const [showForm, setShowForm] = useState(false);
  const [newTag, setNewTag] = useState({ name: '', color: '#6366f1' });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleCreateTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTag.name.trim()) {
      toast.error('请输入标签名称');
      return;
    }
    setIsSubmitting(true);
    try {
      const tag = await tagsAPI.create(newTag);
      onTagsChange([...tags, tag]);
      setNewTag({ name: '', color: '#6366f1' });
      setShowForm(false);
      toast.success('标签创建成功');
    } catch (error) {
      toast.error('创建标签失败');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteTag = async (tagId: number) => {
    try {
      await tagsAPI.delete(tagId);
      onTagsChange(tags.filter((t) => t.id !== tagId));
      toast.success('标签删除成功');
    } catch (error) {
      toast.error('删除标签失败');
    }
  };

  const colorOptions = [
    '#ef4444', '#f97316', '#eab308', '#22c55e', '#06b6d4',
    '#3b82f6', '#6366f1', '#a855f7', '#ec4899', '#64748b',
  ];

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 dark:bg-gray-800 dark:border-gray-700">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-800 dark:text-white">标签管理</h3>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 px-3 py-1.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm"
        >
          <Plus className="h-4 w-4" />
          添加标签
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreateTag} className="mb-4 p-3 bg-gray-50 rounded-lg dark:bg-gray-700/50">
          <div className="flex gap-3">
            <input
              type="text"
              value={newTag.name}
              onChange={(e) => setNewTag({ ...newTag, name: e.target.value })}
              placeholder="标签名称"
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white dark:bg-gray-700 dark:border-gray-600 dark:text-white dark:placeholder-gray-500"
            />
            <div className="flex items-center gap-2">
              <Palette className="h-5 w-5 text-gray-500 dark:text-gray-400" />
              <div className="flex gap-1">
                {colorOptions.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setNewTag({ ...newTag, color })}
                    className={`w-6 h-6 rounded-full border-2 transition-transform ${
                      newTag.color === color ? 'border-gray-800 scale-110 dark:border-white' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                '创建'
              )}
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-2">
        {tags.map((tag) => (
          <span
            key={tag.id}
            className="flex items-center gap-1 px-3 py-1 rounded-full text-sm font-medium group"
            style={{ backgroundColor: `${tag.color}20`, color: tag.color }}
          >
            {tag.name}
            <button
              onClick={() => handleDeleteTag(tag.id)}
              className="opacity-0 group-hover:opacity-100 hover:text-red-600 transition-all"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        {tags.length === 0 && (
          <p className="text-gray-500 text-sm dark:text-gray-400">暂无标签，点击上方按钮添加</p>
        )}
      </div>
    </div>
  );
};

export default TagList;
