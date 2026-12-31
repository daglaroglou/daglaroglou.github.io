import Headline from "@/components/Headline";
import { Link } from "react-router-dom";
import { Chassis, Panel, type Tone } from "@/components/Chassis";
import { PostDate } from "@/components/home/Journal";
import blogPosts from "@/data/blog-posts.json";

const Blog = () => (
  <div className="shell pb-24 pt-32 md:pb-36 md:pt-44">
    <Headline as="h1" className="slab-2xl">Writing</Headline>
    <p className="mt-5 max-w-[48ch] text-lg text-muted-foreground">Notes on things I have built and what I learned doing it.</p>
    <div className="mt-12 md:mt-16">
      <Chassis>
        {blogPosts.map((post, i) => (
          <Panel
            key={post.id}
            as="article"
            tone={([4, 2, 3, 6] as Tone[])[i % 4]}
            className="group !p-0 md:col-span-3"
          >
            <Link to={`/blog/${post.id}`} className="grid -outline-offset-4 md:grid-cols-3">
              <div className="flex flex-col p-[clamp(1.25rem,2.2vw,2.25rem)] max-md:order-2 md:col-span-2">
                <h2 className="slab slab-lg max-w-[20ch] decoration-1 underline-offset-[0.15em] group-hover:underline">
                  {post.title}
                </h2>
                <p className="mb-8 mt-4 max-w-[56ch] text-lg text-muted-foreground">{post.excerpt}</p>
                <p className="mt-auto">
                  <PostDate date={post.date} />
                </p>
              </div>
              {post.image && (
                <img src={post.image} alt="" className="size-full max-h-72 object-cover object-left md:max-h-none md:min-h-64" />
              )}
            </Link>
          </Panel>
        ))}
      </Chassis>
    </div>
  </div>
);

export default Blog;
