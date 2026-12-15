export type CatalogCourse = {
  category: string
  category_sort: number
  course: string
  course_sort: number
}

// Titles only. Course files are private Storage objects and are never bundled.
export const CATALOG: CatalogCourse[] = [
  { category: 'Pivot Point Fundamentals', category_sort: 10, course: '101C.01 Healthy Body and Mind', course_sort: 10 },
  {
    category: 'Pivot Point Fundamentals',
    category_sort: 10,
    course: '102C.01-08 and 11-17 Science/anatomy/infection control lessons',
    course_sort: 20,
  },
  { category: 'Pivot Point Fundamentals', category_sort: 10, course: '104C.01-06', course_sort: 30 },
  { category: 'Pivot Point Fundamentals', category_sort: 10, course: '105C.01-02 Sculpture', course_sort: 40 },
  { category: 'Pivot Point Fundamentals', category_sort: 10, course: '107C.01-02 Hair Design', course_sort: 50 },
  { category: 'Pivot Point Fundamentals', category_sort: 10, course: '109C.01-04 Wigs & Hair Additions', course_sort: 60 },
  { category: 'Pivot Point Fundamentals', category_sort: 10, course: '113C.01 Nail Theory', course_sort: 70 },
  { category: 'Aveda Color', category_sort: 20, course: 'Color Fundamentals', course_sort: 10 },
  { category: 'Aveda Color', category_sort: 20, course: 'Aveda Permanent Color', course_sort: 20 },
  { category: 'Aveda Color', category_sort: 20, course: 'Color Cleanse Application', course_sort: 30 },
  { category: 'Aveda Color', category_sort: 20, course: 'Virgin Darker Application', course_sort: 40 },
  { category: 'Cutting & Styling', category_sort: 30, course: 'Haircutting Curriculum', course_sort: 10 },
  { category: 'Cutting & Styling', category_sort: 30, course: 'Circles Technique', course_sort: 20 },
  { category: 'Cutting & Styling', category_sort: 30, course: 'Mastering Movement Round Brush', course_sort: 30 },
  { category: 'Cutting & Styling', category_sort: 30, course: 'Texture Essentials', course_sort: 40 },
  { category: 'Cutting & Styling', category_sort: 30, course: 'What is Hair', course_sort: 50 },
  { category: 'Cutting & Styling', category_sort: 30, course: 'Station Setup', course_sort: 60 },
  { category: 'Cutting & Styling', category_sort: 30, course: 'Aveda Men', course_sort: 70 },
  { category: 'Skin & Esthetics', category_sort: 40, course: 'Peels and Enzymes', course_sort: 10 },
  { category: 'Skin & Esthetics', category_sort: 40, course: "Wood's Lamp", course_sort: 20 },
  { category: 'Skin & Esthetics', category_sort: 40, course: 'Microneedling', course_sort: 30 },
  { category: 'Skin & Esthetics', category_sort: 40, course: 'Mastering Eye Applications', course_sort: 40 },
  { category: 'Skin & Esthetics', category_sort: 40, course: 'Vintage Makeup', course_sort: 50 },
  { category: 'Massage', category_sort: 50, course: "Tappan's Handbook", course_sort: 10 },
  { category: 'Program', category_sort: 60, course: 'Student Handbook', course_sort: 10 },
  { category: 'Program', category_sort: 60, course: 'Phase 1 Product Knowledge', course_sort: 20 },
  { category: 'Program', category_sort: 60, course: 'Phase 1 Final Practical', course_sort: 30 },
]

export function catalogKey(course: Pick<CatalogCourse, 'category' | 'course'>): string {
  return `${course.category}\u0000${course.course}`
}
